import { Buffer } from 'buffer';
import { audioRecorderService } from './audioRecorderService';
import { ttsService } from './ttsService';
import { useProviderStore } from '../stores/providerStore';
import type { VoiceProviderId } from '../types';

export interface LiveTranscriptItem {
  id: string;
  role: 'user' | 'assistant' | 'status';
  text: string;
}

export type LiveCallState = 'idle' | 'connecting' | 'connected' | 'error';

interface LiveCallCallbacks {
  onState: (state: LiveCallState, detail?: string) => void;
  onTranscript: (item: LiveTranscriptItem) => void;
  onLevel: (rms: number) => void;
}

function float32ToInt16Base64(samples: Float32Array): string {
  const int16 = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  return Buffer.from(bytes).toString('base64');
}

class LiveVoiceService {
  private ws: WebSocket | null = null;
  private unsubSamples: (() => void) | null = null;
  private unsubLevel: (() => void) | null = null;
  private muted = false;
  private active = false;
  private pendingAssistantText = '';

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  async startRealtimeCall(
    provider: VoiceProviderId,
    callbacks: LiveCallCallbacks,
  ): Promise<void> {
    if (provider !== 'gemini' && provider !== 'openai' && provider !== 'grok') {
      throw new Error(
        'Realtime Live Call is only available on Gemini Live (free key), OpenAI Realtime, or xAI Grok Voice. Use Push-to-Talk Voice Mode for this provider.',
      );
    }

    const store = useProviderStore.getState();
    const apiKey = await store.getApiKey(provider);
    if (!apiKey) {
      throw new Error(
        provider === 'gemini'
          ? 'Add your free Gemini AI Studio API key in Settings -> Provider Keys to start a Live Call.'
          : `Add your ${provider.toUpperCase()} API key in Settings -> Provider Keys.`,
      );
    }

    await this.stopRealtimeCall();
    this.active = true;
    this.muted = false;
    this.pendingAssistantText = '';
    callbacks.onState('connecting');

    await audioRecorderService.startRecording();
    this.unsubLevel = audioRecorderService.onAudioLevel(rms => {
      callbacks.onLevel(this.muted ? 0 : rms);
    });

    if (provider === 'gemini') {
      const modelId = store.modelsByProvider.gemini || 'gemini-4-live';
      const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(
        apiKey,
      )}`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            setup: {
              model: `models/${modelId}`,
              generationConfig: {
                responseModalities: ['TEXT'],
              },
              systemInstruction: {
                parts: [
                  {
                    text: 'You are LocalLab Live Voice Assistant. Reply concisely and clearly in natural spoken sentences.',
                  },
                ],
              },
            },
          }),
        );
        callbacks.onState('connected', `Gemini Live (${modelId})`);
        this.unsubSamples = audioRecorderService.onAudioSamples(samples => {
          if (this.muted || ws.readyState !== WebSocket.OPEN) return;
          ws.send(
            JSON.stringify({
              realtimeInput: {
                mediaChunks: [
                  {
                    mimeType: 'audio/pcm;rate=16000',
                    data: float32ToInt16Base64(samples),
                  },
                ],
              },
            }),
          );
        });
      };

      ws.onmessage = evt => {
        try {
          const msg = JSON.parse(String(evt.data));
          const serverContent = msg?.serverContent;
          if (serverContent?.interrupted) {
            ttsService.stop();
            this.pendingAssistantText = '';
            return;
          }
          const parts = serverContent?.modelTurn?.parts;
          if (Array.isArray(parts)) {
            const chunkText = parts.map((p: any) => p.text || '').join('');
            if (chunkText) {
              this.pendingAssistantText += chunkText;
            }
          }
          if (serverContent?.turnComplete && this.pendingAssistantText.trim()) {
            const finalText = this.pendingAssistantText.trim();
            this.pendingAssistantText = '';
            callbacks.onTranscript({
              id: `${Date.now()}-a`,
              role: 'assistant',
              text: finalText,
            });
            ttsService.speak(finalText).catch(() => {});
          }
        } catch {}
      };

      ws.onerror = () => {
        if (this.active) {
          callbacks.onState('error', 'Gemini Live WebSocket connection failed. Check your API key or internet.');
        }
      };

      ws.onclose = () => {
        if (this.active) {
          this.cleanupMic();
          callbacks.onState('idle');
        }
      };
      return;
    }

    // OpenAI Realtime / xAI Grok Voice optional paid routes
    const wsUrl =
      provider === 'openai'
        ? `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(
            store.modelsByProvider.openai || 'gpt-realtime',
          )}`
        : 'wss://api.x.ai/v1/realtime';

    const ws = new (WebSocket as any)(wsUrl, [], {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(provider === 'openai' ? { 'OpenAI-Beta': 'realtime=v1' } : {}),
      },
    }) as WebSocket;
    this.ws = ws;

    ws.onopen = () => {
      callbacks.onState('connected', `${provider.toUpperCase()} Realtime`);
      this.unsubSamples = audioRecorderService.onAudioSamples(samples => {
        if (this.muted || ws.readyState !== WebSocket.OPEN) return;
        ws.send(
          JSON.stringify({
            type: 'input_audio_buffer.append',
            audio: float32ToInt16Base64(samples),
          }),
        );
      });
    };

    ws.onmessage = evt => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (msg.type === 'response.text.delta' && msg.delta) {
          this.pendingAssistantText += msg.delta;
        } else if (msg.type === 'response.done' && this.pendingAssistantText.trim()) {
          const text = this.pendingAssistantText.trim();
          this.pendingAssistantText = '';
          callbacks.onTranscript({
            id: `${Date.now()}-a`,
            role: 'assistant',
            text,
          });
          ttsService.speak(text).catch(() => {});
        }
      } catch {}
    };

    ws.onerror = () => {
      if (this.active) {
        callbacks.onState('error', `${provider.toUpperCase()} Realtime connection failed.`);
      }
    };

    ws.onclose = () => {
      if (this.active) {
        this.cleanupMic();
        callbacks.onState('idle');
      }
    };
  }

  private cleanupMic() {
    this.unsubSamples?.();
    this.unsubSamples = null;
    this.unsubLevel?.();
    this.unsubLevel = null;
    audioRecorderService.cancelRecording();
  }

  async stopRealtimeCall(): Promise<void> {
    this.active = false;
    this.cleanupMic();
    await ttsService.stop();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
}

export const liveVoiceService = new LiveVoiceService();
