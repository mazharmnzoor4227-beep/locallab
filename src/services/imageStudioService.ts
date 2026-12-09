import { NativeModules } from 'react-native';
import RNFS from 'react-native-fs';
import { Buffer } from 'buffer';
import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { localDreamGeneratorService } from './localDreamGenerator';
import { useModelStore } from '../stores/modelStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useImageStudioStore } from '../stores/imageStudioStore';
import type { StudioResultItem } from '../types';
import { generateId } from '../utils/generateId';
import logger from '../utils/logger';

const { ImageToolsModule, MediaShareModule } = NativeModules;

const STUDIO_DIR = `${RNFS.DocumentDirectoryPath}/image_studio`;
const TMP_DIR = `${RNFS.CachesDirectoryPath}/image_tools_tmp`;

async function readBinAsFloat32(binPath: string): Promise<Float32Array> {
  const b64 = await RNFS.readFile(binPath, 'base64');
  const buf = Buffer.from(b64, 'base64');
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return new Float32Array(copy.buffer);
}

async function writeFloat32ToBin(arr: Float32Array, outPath: string): Promise<void> {
  const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  await RNFS.writeFile(outPath, Buffer.from(bytes).toString('base64'), 'base64');
}

class ImageStudioService {
  getInstalledSdModels() {
    const installed = useModelStore.getState().installedModels;
    return [
      installed['xororz/sd-mnn/AbsoluteReality'],
      installed['xororz/sd-mnn/AnythingV5'],
    ].filter((x): x is NonNullable<typeof x> => !!x);
  }

  getInstalledBgModel() {
    const installed = useModelStore.getState().installedModels;
    return (
      installed['briaai/RMBG-1.4'] ?? installed['AIvocado/u2netp'] ?? null
    );
  }

  getInstalledUpscaleModel() {
    return (
      useModelStore.getState().installedModels[
        'crustythesockk/RealESRGAN-x4plus-dynamic'
      ] ?? null
    );
  }

  async generateImage(opts: {
    prompt: string;
    negativePrompt?: string;
    modelId?: string;
    onProgress: (step: number, totalSteps: number) => void;
    onPreview: (previewPath: string) => void;
  }): Promise<StudioResultItem> {
    const installed = useModelStore.getState().installedModels;
    const sdRecord =
      (opts.modelId && installed[opts.modelId]) || this.getInstalledSdModels()[0];
    if (!sdRecord) {
      throw new Error('Download an SD 1.5 image model first.');
    }

    const startedAt = Date.now();
    const { threads } = useSettingsStore.getState().inference;
    const nThreads = threads > 0 ? threads : 4;

    const loadedPath = await localDreamGeneratorService.getLoadedModelPath();
    if (loadedPath !== sdRecord.dirPath) {
      await localDreamGeneratorService.loadModel(sdRecord.dirPath, nThreads, {
        backend: 'mnn',
        modelId: sdRecord.modelId,
      });
    }

    const res = await localDreamGeneratorService.generateImage(
      {
        prompt: opts.prompt,
        negativePrompt: opts.negativePrompt,
        width: 512,
        height: 512,
        steps: 20,
        guidanceScale: 7.5,
        useOpenCL: true,
        previewInterval: 4,
      },
      p => opts.onProgress(p.step, p.totalSteps),
      pv => opts.onPreview(pv.previewPath),
    );

    const item: StudioResultItem = {
      id: res.id || generateId(),
      tool: 'generate',
      path: res.imagePath,
      prompt: opts.prompt,
      width: res.width || 512,
      height: res.height || 512,
      createdAt: Date.now(),
      durationMs: Date.now() - startedAt,
    };
    useImageStudioStore.getState().addResult(item);
    return item;
  }

  async cancelGeneration(): Promise<void> {
    await localDreamGeneratorService.cancelGeneration();
  }

  async removeBackground(opts: {
    imageUri: string;
    onStatus: (text: string) => void;
  }): Promise<StudioResultItem> {
    if (!ImageToolsModule) {
      throw new Error('Native ImageToolsModule is unavailable.');
    }
    const bgModel = this.getInstalledBgModel();
    if (!bgModel) {
      throw new Error('Download RMBG-1.4 or U2-Net-P first.');
    }

    const isRmbg = bgModel.modelId === 'briaai/RMBG-1.4';
    const size = isRmbg ? 1024 : 320;
    const [mR, mG, mB] = isRmbg ? [0.5, 0.5, 0.5] : [0.485, 0.456, 0.406];
    const [sR, sG, sB] = isRmbg ? [1.0, 1.0, 1.0] : [0.229, 0.224, 0.225];

    await RNFS.mkdir(STUDIO_DIR);
    await RNFS.mkdir(TMP_DIR);
    const id = generateId();
    const inBin = `${TMP_DIR}/${id}_in.bin`;
    const maskBin = `${TMP_DIR}/${id}_mask.bin`;
    const transparentPath = `${STUDIO_DIR}/${id}_cutout.png`;
    const whiteBgPath = `${STUDIO_DIR}/${id}_white.png`;

    const startedAt = Date.now();
    let session: InferenceSession | null = null;
    try {
      opts.onStatus('Preparing image…');
      await ImageToolsModule.preprocessNchwFloat32(
        opts.imageUri,
        size,
        size,
        mR,
        mG,
        mB,
        sR,
        sG,
        sB,
        inBin,
      );

      opts.onStatus(`Running ${isRmbg ? 'RMBG-1.4' : 'U2-Net-P'} on-device…`);
      session = await InferenceSession.create(bgModel.primaryPath);
      const inputData = await readBinAsFloat32(inBin);
      const inputName = session.inputNames[0];
      const inputTensor = new Tensor('float32', inputData, [1, 3, size, size]);
      const outputs = await session.run({ [inputName]: inputTensor });
      const outputName = session.outputNames[0];
      const outData = outputs[outputName].data as Float32Array;
      const maskSlice = outData.slice(0, size * size);

      opts.onStatus('Compositing transparent & white PNG…');
      await writeFloat32ToBin(maskSlice, maskBin);

      const transRes = await ImageToolsModule.applyMaskAndSavePng(
        opts.imageUri,
        maskBin,
        size,
        size,
        true,
        false,
        transparentPath,
      );
      await ImageToolsModule.applyMaskAndSavePng(
        opts.imageUri,
        maskBin,
        size,
        size,
        true,
        true,
        whiteBgPath,
      );

      const item: StudioResultItem = {
        id,
        tool: 'rmbg',
        path: transRes.path,
        transparentPath: transRes.path,
        whiteBgPath,
        width: transRes.width,
        height: transRes.height,
        createdAt: Date.now(),
        durationMs: Date.now() - startedAt,
      };
      useImageStudioStore.getState().addResult(item);
      return item;
    } finally {
      try {
        await session?.release?.();
      } catch (e) {
        logger.warn('[ImageStudio] session release:', e);
      }
      await RNFS.unlink(inBin).catch(() => {});
      await RNFS.unlink(maskBin).catch(() => {});
    }
  }

  async upscaleImage(opts: {
    imageUri: string;
    scale: 2 | 4;
    onStatus: (text: string) => void;
  }): Promise<StudioResultItem> {
    if (!ImageToolsModule) {
      throw new Error('Native ImageToolsModule is unavailable.');
    }
    const model = this.getInstalledUpscaleModel();
    if (!model) {
      throw new Error('Download Real-ESRGAN x4plus first.');
    }

    await RNFS.mkdir(STUDIO_DIR);
    await RNFS.mkdir(TMP_DIR);
    const id = generateId();
    const inBin = `${TMP_DIR}/${id}_up_in.bin`;
    const outBin = `${TMP_DIR}/${id}_up_out.bin`;
    const outPng = `${STUDIO_DIR}/${id}_${opts.scale}x.png`;

    const startedAt = Date.now();
    let session: InferenceSession | null = null;
    try {
      opts.onStatus('Preparing image for super-resolution…');
      // Cap input longest side to 384px on mobile so 4x output stays safe on 4–6 GB RAM
      const prep = await ImageToolsModule.prepareForUpscale(
        opts.imageUri,
        384,
        inBin,
      );
      const w: number = prep.width;
      const h: number = prep.height;

      opts.onStatus(`Running Real-ESRGAN (${opts.scale}x)…`);
      session = await InferenceSession.create(model.primaryPath);
      const inputData = await readBinAsFloat32(inBin);
      const inputName = session.inputNames[0];
      const inputTensor = new Tensor('float32', inputData, [1, 3, h, w]);
      const outputs = await session.run({ [inputName]: inputTensor });
      const outputName = session.outputNames[0];
      const outTensor = outputs[outputName];
      const outDims = outTensor.dims;
      const outH = Number(outDims[2] ?? h * 4);
      const outW = Number(outDims[3] ?? w * 4);

      opts.onStatus('Saving upscaled PNG…');
      await writeFloat32ToBin(outTensor.data as Float32Array, outBin);
      const saved = await ImageToolsModule.saveUpscaledRgbPng(
        outBin,
        outW,
        outH,
        opts.scale === 2 ? 2 : 1,
        outPng,
      );

      const item: StudioResultItem = {
        id,
        tool: 'upscale',
        path: saved.path,
        width: saved.width,
        height: saved.height,
        createdAt: Date.now(),
        durationMs: Date.now() - startedAt,
      };
      useImageStudioStore.getState().addResult(item);
      return item;
    } finally {
      try {
        await session?.release?.();
      } catch {}
      await RNFS.unlink(inBin).catch(() => {});
      await RNFS.unlink(outBin).catch(() => {});
    }
  }

  async saveToGallery(filePath: string, namePrefix = 'locallab'): Promise<string> {
    if (!ImageToolsModule?.saveToGallery) {
      throw new Error('Gallery save is not available.');
    }
    const name = `${namePrefix}_${Date.now()}.png`;
    return ImageToolsModule.saveToGallery(filePath, name);
  }

  async shareImage(filePath: string): Promise<void> {
    if (!MediaShareModule?.shareFile) {
      throw new Error('Share sheet is not available.');
    }
    await MediaShareModule.shareFile(filePath, 'image/png');
  }
}

export const imageStudioService = new ImageStudioService();
