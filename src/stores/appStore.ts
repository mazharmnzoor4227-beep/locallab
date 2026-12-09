import { useSettingsStore } from './settingsStore';
import { useModelStore } from './modelStore';
import type { DeviceInfo, DownloadedModel } from '../types';

/**
 * Lightweight bridge preserving the OGAM `useAppStore.getState()` interface
 * expected by restored OGAM native-engine services (llm.ts, hardware.ts, etc.).
 */
export const useAppStore = {
  getState: () => {
    const settings = useSettingsStore.getState().inference;
    const installed = useModelStore.getState().installedModels;
    const downloadedModels: DownloadedModel[] = Object.values(installed).map(rec => ({
      id: rec.modelId,
      name: rec.modelId,
      author: rec.modelId.split('/')[0] || 'local',
      filePath: rec.primaryPath,
      fileName: rec.primaryPath.split('/').pop() || 'model.gguf',
      fileSize: rec.sizeBytes,
      quantization: 'Q4_K_M',
      downloadedAt: new Date(rec.installedAt).toISOString(),
      mmProjPath: rec.auxPath,
      isVisionModel: !!rec.auxPath,
      engine: 'llama' as const,
    }));
    const totalGb = useModelStore.getState().detectedRamGb || 6;
    const deviceInfo: DeviceInfo = {
      totalMemory: totalGb * 1024 ** 3,
      usedMemory: 0,
      availableMemory: totalGb * 0.55 * 1024 ** 3,
      deviceModel: 'Android',
      systemName: 'Android',
      systemVersion: '15',
      isEmulator: false,
    };
    return {
      settings: {
        temperature: settings.temperature,
        maxTokens: settings.maxTokens,
        contextLength: settings.contextLength,
        nThreads: settings.threads > 0 ? settings.threads : 4,
        nBatch: 512,
        flashAttn: true,
        enableGpu: false,
        gpuLayers: 0,
        cacheType: 'q8_0',
        inferenceBackend: 'cpu',
        thinkingEnabled: true,
        reasoningBudget: -1,
        speculativeDecoding: false,
        speculativeDraftMax: 3,
        systemPrompt:
          'You are LocalLab, an AI assistant running privately on the user\'s phone. Answer in the language the user writes in.',
      },
      downloadedModels,
      deviceInfo,
      setModelMaxContext: (ctx: number | null) => {
        useModelStore.getState().setLoadedModelContext(ctx);
      },
    };
  },
};
