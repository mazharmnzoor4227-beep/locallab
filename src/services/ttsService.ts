import { NativeEventEmitter, NativeModules } from 'react-native';
import RNFS from 'react-native-fs';
import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { useModelStore } from '../stores/modelStore';
import logger from '../utils/logger';

const { LocalTtsModule } = NativeModules;

type TtsListener = (speaking: boolean) => void;

/**
 * Minimal character-level / grapheme-to-phoneme mapper for Piper en_US-lessac-low
 * using the model's own phoneme_id_map when Piper is downloaded, with seamless
 * fallback to Android's offline TextToSpeech engine.
 */
function textToPiperIds(
  text: string,
  phonemeIdMap: Record<string, number[]>,
): number[] {
  const padId = phonemeIdMap._?.[0] ?? 0;
  const bosId = phonemeIdMap['^']?.[0] ?? 1;
  const eosId = phonemeIdMap.$?.[0] ?? 2;
  const spaceId = phonemeIdMap[' ']?.[0] ?? 3;

  const normalized = text
    .toLowerCase()
    .replace(/[`*_#>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const ids: number[] = [bosId, padId];
  for (const ch of normalized) {
    if (ch === ' ') {
      ids.push(spaceId, padId);
      continue;
    }
    const mapped = phonemeIdMap[ch];
    if (mapped && mapped.length > 0) {
      ids.push(mapped[0], padId);
    }
  }
  ids.push(eosId);
  return ids;
}

function encodeWav16BitMono(samples: Float32Array, sampleRate: number): Uint8Array {
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

class TtsService {
  private piperSession: InferenceSession | null = null;
  private piperConfig: any = null;
  private listeners = new Set<TtsListener>();
  private emitter: NativeEventEmitter | null = null;

  constructor() {
    if (LocalTtsModule) {
      this.emitter = new NativeEventEmitter(LocalTtsModule);
      this.emitter.addListener('LocalTtsState', (e: { status: string }) => {
        const speaking = e.status === 'speaking';
        this.listeners.forEach(cb => cb(speaking));
      });
    }
  }

  onSpeakingChange(cb: TtsListener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  isPiperInstalled(): boolean {
    return !!useModelStore.getState().installedModels['rhasspy/piper-en_US-lessac-low'];
  }

  private async ensurePiper(): Promise<boolean> {
    const rec =
      useModelStore.getState().installedModels['rhasspy/piper-en_US-lessac-low'];
    if (!rec) return false;
    if (this.piperSession && this.piperConfig) return true;
    try {
      if (rec.auxPath && (await RNFS.exists(rec.auxPath))) {
        const raw = await RNFS.readFile(rec.auxPath, 'utf8');
        this.piperConfig = JSON.parse(raw);
      }
      this.piperSession = await InferenceSession.create(rec.primaryPath);
      return true;
    } catch (err) {
      logger.warn('[TTS] Piper load failed, falling back to Android TTS:', err);
      return false;
    }
  }

  async speak(text: string): Promise<void> {
    const clean = text.replace(/```[\s\S]*?```/g, 'code block').trim();
    if (!clean) return;

    // Prefer downloaded on-device Piper ONNX when available for short/medium replies
    if (this.isPiperInstalled() && clean.length <= 450) {
      const ok = await this.ensurePiper();
      if (ok && this.piperSession && this.piperConfig?.phoneme_id_map) {
        try {
          const ids = textToPiperIds(clean, this.piperConfig.phoneme_id_map);
          const inputIds = BigInt64Array.from(ids.map(n => BigInt(n)));
          const inputLengths = BigInt64Array.from([BigInt(ids.length)]);
          const scales = Float32Array.from([
            this.piperConfig.inference?.noise_scale ?? 0.667,
            this.piperConfig.inference?.length_scale ?? 1.0,
            this.piperConfig.inference?.noise_w ?? 0.8,
          ]);
          const outputs = await this.piperSession.run({
            input: new Tensor('int64', inputIds, [1, ids.length]),
            input_lengths: new Tensor('int64', inputLengths, [1]),
            scales: new Tensor('float32', scales, [3]),
          });
          const outKey = this.piperSession.outputNames[0];
          const audio = outputs[outKey].data as Float32Array;
          const sampleRate = this.piperConfig.audio?.sample_rate ?? 16000;
          const wav = encodeWav16BitMono(audio, sampleRate);
          const wavPath = `${RNFS.CachesDirectoryPath}/piper_reply.wav`;
          const { Buffer } = require('buffer');
          await RNFS.writeFile(wavPath, Buffer.from(wav).toString('base64'), 'base64');
          await LocalTtsModule?.playWavFile(wavPath);
          return;
        } catch (err) {
          logger.warn('[TTS] Piper synthesis error, using system offline TTS:', err);
        }
      }
    }

    if (!LocalTtsModule?.speakSystem) {
      throw new Error('On-device text-to-speech is not available.');
    }
    await LocalTtsModule.speakSystem(clean, 1.0);
  }

  async stop(): Promise<void> {
    try {
      await LocalTtsModule?.stop();
    } catch {}
    this.listeners.forEach(cb => cb(false));
  }
}

export const ttsService = new TtsService();
