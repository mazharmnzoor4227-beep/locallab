import { initLlama, type LlamaContext } from 'llama.rn';
import { initWhisper, type WhisperContext } from 'whisper.rn';
import { PermissionsAndroid, Platform } from 'react-native';
import RNFS from 'react-native-fs';
import { audioRecorderService } from './audioRecorderService';
import { cleanTranscription } from './whisperModels';
import { useModelStore } from '../stores/modelStore';
import { useSettingsStore } from '../stores/settingsStore';
import { APP_CONFIG } from '../constants';
import type { ChatMessage } from '../types';
import logger from '../utils/logger';

class LocalChatEngine {
  private llamaCtx: LlamaContext | null = null;
  private loadedModelId: string | null = null;
  private multimodalReady = false;
  private isGenerating = false;
  private stopRequested = false;

  private whisperCtx: WhisperContext | null = null;
  private loadedWhisperPath: string | null = null;

  async ensureModelLoaded(modelId: string): Promise<void> {
    const installed = useModelStore.getState().installedModels[modelId];
    if (!installed) {
      throw new Error('Model is not downloaded yet.');
    }
    if (this.llamaCtx && this.loadedModelId === modelId) {
      useModelStore.getState().setLoadedModel(modelId);
      return;
    }

    useModelStore.getState().setLoadingModelId(modelId);
    try {
      await this.unloadLlama();
      const { inference } = useSettingsStore.getState();
      const totalGb = useModelStore.getState().detectedRamGb || 6;
      const nThreads = inference.threads > 0 ? inference.threads : 4;
      const nCtx = inference.contextLength || APP_CONFIG.maxContextLength;

      const ctx = await initLlama({
        model: installed.primaryPath,
        use_mlock: false,
        use_mmap: totalGb <= 6.5,
        n_ctx: nCtx,
        n_batch: 512,
        n_ubatch: 512,
        n_threads: nThreads,
        n_gpu_layers: 0,
        flash_attn_type: 'auto',
        cache_type_k: 'q8_0',
        cache_type_v: 'q8_0',
      });

      let mmOk = false;
      if (installed.auxPath && (await RNFS.exists(installed.auxPath))) {
        try {
          mmOk = await ctx.initMultimodal({
            path: installed.auxPath,
            use_gpu: false,
          });
        } catch (err) {
          logger.warn('[LocalChatEngine] initMultimodal failed:', err);
        }
      }

      this.llamaCtx = ctx;
      this.loadedModelId = modelId;
      this.multimodalReady = mmOk;
      useModelStore.getState().setLoadedModel(modelId);
      useModelStore.getState().setLoadedModelContext(nCtx);
    } finally {
      useModelStore.getState().setLoadingModelId(null);
    }
  }

  async unloadLlama(): Promise<void> {
    if (this.llamaCtx) {
      try {
        await this.llamaCtx.release();
      } catch {}
      this.llamaCtx = null;
    }
    this.loadedModelId = null;
    this.multimodalReady = false;
    useModelStore.getState().setLoadedModel(null);
  }

  isMultimodalLoaded(): boolean {
    return this.multimodalReady;
  }

  async generateReply(opts: {
    modelId: string;
    history: ChatMessage[];
    onToken: (accumulated: string, reasoning: string) => void;
    onDone: (finalText: string, finalReasoning: string, tps?: number) => void;
    onError: (err: Error) => void;
  }): Promise<void> {
    if (this.isGenerating) {
      throw new Error('Generation already in progress');
    }
    this.isGenerating = true;
    this.stopRequested = false;

    try {
      await this.ensureModelLoaded(opts.modelId);
      const ctx = this.llamaCtx;
      if (!ctx) throw new Error('Model failed to load');

      const { inference } = useSettingsStore.getState();
      const oaiMessages: Array<{ role: string; content: any }> = [
        { role: 'system', content: APP_CONFIG.defaultSystemPrompt },
      ];

      for (const m of opts.history) {
        if (m.role === 'system') continue;
        if (m.attachments && m.attachments.length > 0 && this.multimodalReady) {
          const parts: any[] = m.attachments.map(att => ({
            type: 'image_url',
            image_url: { url: `file://${att.path.replace(/^file:\/\//, '')}` },
          }));
          if (m.content.trim()) {
            parts.push({ type: 'text', text: m.content });
          }
          oaiMessages.push({ role: m.role, content: parts });
        } else {
          oaiMessages.push({ role: m.role, content: m.content });
        }
      }

      let rawAcc = '';
      let reasoningAcc = '';
      const startedAt = Date.now();
      let tokenCount = 0;

      const result = await ctx.completion(
        {
          messages: oaiMessages,
          n_predict: inference.maxTokens || 1024,
          temperature: inference.temperature ?? 0.7,
          top_p: 0.9,
          stop: ['<|im_end|>', '<|eot_id|>', '</s>', '<end_of_turn>'],
        },
        data => {
          if (this.stopRequested) return;
          tokenCount += 1;
          if (data.content !== undefined) {
            rawAcc = data.accumulated_text ?? rawAcc + (data.token || '');
          } else if (data.token) {
            rawAcc += data.token;
          }
          if (data.reasoning_content) {
            reasoningAcc += data.reasoning_content;
          }
          const parsed = splitThinkTags(rawAcc, reasoningAcc);
          opts.onToken(parsed.content, parsed.reasoning);
        },
      );

      const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
      const finalRaw = result?.text ?? rawAcc;
      const finalReasoning = result?.reasoning_content ?? reasoningAcc;
      const parsed = splitThinkTags(finalRaw, finalReasoning);
      const tps =
        result?.timings?.predicted_per_second ??
        Math.round((tokenCount / elapsedSec) * 10) / 10;

      opts.onDone(parsed.content, parsed.reasoning, tps);
    } catch (err: any) {
      opts.onError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      this.isGenerating = false;
    }
  }

  async stopGeneration(): Promise<void> {
    this.stopRequested = true;
    try {
      await this.llamaCtx?.stopCompletion();
    } catch {}
  }

  isWhisperInstalled(): boolean {
    return !!useModelStore.getState().installedModels['ggerganov/whisper.cpp-tiny'];
  }

  async startMicRecording(): Promise<string> {
    if (Platform.OS === 'android') {
      const status = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      if (status !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error('Microphone permission is required for voice input.');
      }
    }
    await audioRecorderService.startRecording();
    return 'recording';
  }

  async stopAndTranscribe(): Promise<string> {
    const { path: audioPath } = await audioRecorderService.stopRecording();
    if (!audioPath) throw new Error('No audio recorded.');

    const rec =
      useModelStore.getState().installedModels['ggerganov/whisper.cpp-tiny'];
    if (!rec) {
      throw new Error(
        'Whisper Tiny is not downloaded. Download it in the Voice category of the Store.',
      );
    }

    if (!this.whisperCtx || this.loadedWhisperPath !== rec.primaryPath) {
      if (this.whisperCtx) {
        await this.whisperCtx.release().catch(() => {});
      }
      this.whisperCtx = await initWhisper({ filePath: rec.primaryPath });
      this.loadedWhisperPath = rec.primaryPath;
    }

    const { promise } = this.whisperCtx.transcribe(audioPath, {
      language: 'auto',
    });
    const res = await promise;
    await RNFS.unlink(audioPath).catch(() => {});
    return cleanTranscription(res.result || '');
  }
}

function splitThinkTags(
  raw: string,
  extraReasoning: string,
): { content: string; reasoning: string } {
  const openIdx = raw.indexOf('<think>');
  if (openIdx === -1) {
    return { content: raw.trimStart(), reasoning: extraReasoning.trim() };
  }
  const closeIdx = raw.indexOf('</think>', openIdx);
  if (closeIdx === -1) {
    const thinking = raw.slice(openIdx + 7);
    const before = raw.slice(0, openIdx);
    return {
      content: before.trim(),
      reasoning: [extraReasoning, thinking].filter(Boolean).join('\n').trim(),
    };
  }
  const thinking = raw.slice(openIdx + 7, closeIdx);
  const content = (raw.slice(0, openIdx) + raw.slice(closeIdx + 8)).trim();
  return {
    content,
    reasoning: [extraReasoning, thinking].filter(Boolean).join('\n').trim(),
  };
}

export const localChatEngine = new LocalChatEngine();
