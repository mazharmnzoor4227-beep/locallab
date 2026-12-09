import { PermissionsAndroid, Platform } from 'react-native';
import RNFS from 'react-native-fs';
import { unzip } from 'react-native-zip-archive';
import { backgroundDownloadService } from './backgroundDownloadService';
import { assertFreeSpace } from './freeSpace';
import { getCatalogModelById } from './catalogService';
import { useModelStore } from '../stores/modelStore';
import type { CatalogModel, ModelFileSpec } from '../types';
import logger from '../utils/logger';

const MODELS_ROOT = `${RNFS.DocumentDirectoryPath}/models`;

function safeFolderName(modelId: string): string {
  return modelId.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function getModelDir(modelId: string): string {
  return `${MODELS_ROOT}/${safeFolderName(modelId)}`;
}

async function ensureNotificationPermission(): Promise<void> {
  if (Platform.OS !== 'android' || Platform.Version < 33) return;
  try {
    await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
  } catch {
    // Non-fatal: WorkManager still runs even if notification is declined.
  }
}

async function dirSizeBytes(dirPath: string): Promise<number> {
  try {
    if (!(await RNFS.exists(dirPath))) return 0;
    const entries = await RNFS.readDir(dirPath);
    let total = 0;
    for (const e of entries) {
      if (e.isDirectory()) {
        total += await dirSizeBytes(e.path);
      } else {
        total += Number(e.size) || 0;
      }
    }
    return total;
  } catch {
    return 0;
  }
}

function downloadSingleFile(
  model: CatalogModel,
  file: ModelFileSpec,
  destPath: string,
  prevDownloadedBytes: number,
  combinedBytes: number,
): Promise<void> {
  return new Promise(async (resolve, reject) => {
    try {
      const info = await backgroundDownloadService.startDownload({
        url: file.url,
        fileName: file.name,
        modelId: model.id,
        modelKey: `${model.id}::${file.role}` as any,
        modelType:
          model.category === 'image'
            ? 'image'
            : model.category === 'voice'
            ? 'stt'
            : 'text',
        quantization: model.quantization,
        totalBytes: file.sizeBytes,
        combinedTotalBytes: combinedBytes,
        sha256: file.sha256,
        isSidecar: file.role !== 'primary',
      });

      const downloadId = info.downloadId;
      useModelStore.getState().setDownloadState(model.id, {
        modelId: model.id,
        downloadId,
        phase: 'downloading',
        bytesDownloaded: prevDownloadedBytes,
        totalBytes: combinedBytes,
        progress: combinedBytes > 0 ? prevDownloadedBytes / combinedBytes : 0,
      });

      backgroundDownloadService.onProgress(downloadId, evt => {
        const cur = prevDownloadedBytes + evt.bytesDownloaded;
        useModelStore.getState().setDownloadState(model.id, {
          modelId: model.id,
          downloadId,
          phase: evt.status === 'paused' ? 'paused' : 'downloading',
          bytesDownloaded: cur,
          totalBytes: combinedBytes,
          progress: combinedBytes > 0 ? Math.min(1, cur / combinedBytes) : 0,
        });
      });

      backgroundDownloadService.onComplete(downloadId, async () => {
        try {
          useModelStore.getState().setDownloadState(model.id, {
            modelId: model.id,
            downloadId,
            phase: 'verifying',
            bytesDownloaded: prevDownloadedBytes + file.sizeBytes,
            totalBytes: combinedBytes,
            progress: Math.min(
              1,
              (prevDownloadedBytes + file.sizeBytes) / combinedBytes,
            ),
          });
          await backgroundDownloadService.moveCompletedDownload(
            downloadId,
            destPath,
          );
          resolve();
        } catch (err) {
          reject(err);
        }
      });

      backgroundDownloadService.onError(downloadId, evt => {
        reject(new Error(evt.reason || 'Download failed'));
      });
    } catch (err) {
      reject(err);
    }
  });
}

class DownloadManagerBridge {
  async startModelDownload(model: CatalogModel): Promise<void> {
    const store = useModelStore.getState();
    const current = store.downloads[model.id];
    if (
      current &&
      (current.phase === 'downloading' ||
        current.phase === 'queued' ||
        current.phase === 'verifying' ||
        current.phase === 'extracting')
    ) {
      return;
    }

    const totalBytes = model.files.reduce((sum, f) => sum + f.sizeBytes, 0);
    try {
      await assertFreeSpace(totalBytes);
    } catch (err: any) {
      store.setDownloadState(model.id, {
        modelId: model.id,
        phase: 'failed',
        bytesDownloaded: 0,
        totalBytes,
        progress: 0,
        error:
          err?.message ||
          `Not enough storage space. Need about ${Math.ceil(totalBytes / (1024 * 1024))} MB free.`,
      });
      return;
    }

    await ensureNotificationPermission();

    const dir = getModelDir(model.id);
    await RNFS.mkdir(dir);

    store.setDownloadState(model.id, {
      modelId: model.id,
      phase: 'queued',
      bytesDownloaded: 0,
      totalBytes,
      progress: 0,
    });

    try {
      let accumulated = 0;
      let primaryPath = '';
      let auxPath: string | undefined;

      for (const file of model.files) {
        const dest = `${dir}/${file.name}`;
        await downloadSingleFile(model, file, dest, accumulated, totalBytes);
        accumulated += file.sizeBytes;
        if (file.role === 'primary') {
          primaryPath = dest;
        } else {
          auxPath = dest;
        }
      }

      if (model.engine === 'localdream-mnn' && primaryPath.endsWith('.zip')) {
        store.setDownloadState(model.id, {
          modelId: model.id,
          phase: 'extracting',
          bytesDownloaded: totalBytes,
          totalBytes,
          progress: 0.98,
        });
        await unzip(primaryPath, dir);
        await RNFS.unlink(primaryPath).catch(() => {});
        primaryPath = dir;
      }

      const actualBytes = await dirSizeBytes(dir);
      store.markInstalled({
        modelId: model.id,
        primaryPath,
        auxPath,
        dirPath: dir,
        sizeBytes: actualBytes > 0 ? actualBytes : totalBytes,
        installedAt: Date.now(),
      });
      store.clearDownloadState(model.id);
    } catch (err: any) {
      const msg = err?.message || 'Download failed';
      logger.warn('[DownloadBridge] failed:', model.id, msg);
      store.setDownloadState(model.id, {
        modelId: model.id,
        phase: 'failed',
        bytesDownloaded: store.downloads[model.id]?.bytesDownloaded ?? 0,
        totalBytes,
        progress: store.downloads[model.id]?.progress ?? 0,
        error: msg,
      });
    }
  }

  async pauseDownload(modelId: string): Promise<void> {
    const dl = useModelStore.getState().downloads[modelId];
    if (!dl?.downloadId) return;
    await backgroundDownloadService.pauseDownload(dl.downloadId);
    useModelStore.getState().setDownloadState(modelId, {
      ...dl,
      phase: 'paused',
    });
  }

  async resumeDownload(modelId: string): Promise<void> {
    const dl = useModelStore.getState().downloads[modelId];
    if (!dl?.downloadId) {
      const model = getCatalogModelById(modelId);
      if (model) await this.startModelDownload(model);
      return;
    }
    await backgroundDownloadService.resumeDownload(dl.downloadId);
    useModelStore.getState().setDownloadState(modelId, {
      ...dl,
      phase: 'downloading',
    });
  }

  async cancelDownload(modelId: string): Promise<void> {
    const dl = useModelStore.getState().downloads[modelId];
    if (dl?.downloadId) {
      await backgroundDownloadService.cancelDownload(dl.downloadId).catch(() => {});
    }
    await RNFS.unlink(getModelDir(modelId)).catch(() => {});
    useModelStore.getState().clearDownloadState(modelId);
  }

  async deleteModel(modelId: string): Promise<void> {
    const rec = useModelStore.getState().installedModels[modelId];
    const dir = rec?.dirPath ?? getModelDir(modelId);
    if (await RNFS.exists(dir)) {
      await RNFS.unlink(dir);
    }
    useModelStore.getState().removeInstalled(modelId);
  }

  async deleteAllModels(): Promise<void> {
    if (await RNFS.exists(MODELS_ROOT)) {
      await RNFS.unlink(MODELS_ROOT);
    }
    useModelStore.getState().clearAllInstalled();
  }

  getTotalUsedBytes(): number {
    const installed = useModelStore.getState().installedModels;
    return Object.values(installed).reduce((sum, r) => sum + (r.sizeBytes || 0), 0);
  }

  getModelsRootPath(): string {
    return MODELS_ROOT;
  }
}

export const downloadManagerBridge = new DownloadManagerBridge();
