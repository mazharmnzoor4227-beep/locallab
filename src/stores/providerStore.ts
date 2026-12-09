import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import type { ProviderConfig, VoiceProviderId } from '../types';

export const PROVIDER_CATALOG: Record<VoiceProviderId, ProviderConfig> = {
  local: {
    id: 'local',
    label: 'On-Device (Offline)',
    model: 'Local GGUF Model',
    supportsRealtimeLiveCall: false,
    realtimeEndpointNote:
      'Runs 100% offline with Whisper STT + local LLM + on-device TTS (Push-to-Talk Voice Mode).',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini AI Studio',
    model: 'gemini-4-live',
    supportsRealtimeLiveCall: true,
    realtimeEndpointNote:
      'Supports true full-duplex Live Call via Gemini Live API (gemini-4-live, free tier key from AI Studio, up to 15 min sessions).',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    baseUrl: 'https://openrouter.ai/api/v1',
    supportsRealtimeLiveCall: false,
    realtimeEndpointNote:
      'OpenRouter has no realtime speech-to-speech WebSocket endpoint — uses Push-to-Talk Voice Mode (Whisper STT -> OpenRouter chat -> On-device TTS).',
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    model: 'llama-3.3-70b-versatile',
    baseUrl: 'https://api.groq.com/openai/v1',
    supportsRealtimeLiveCall: false,
    realtimeEndpointNote:
      'Groq uses request/response inference — Push-to-Talk Voice Mode active (Whisper STT -> Groq chat -> On-device TTS).',
  },
  ollama: {
    id: 'ollama',
    label: 'Ollama (Local Network)',
    model: 'llama3.2',
    baseUrl: 'http://127.0.0.1:11434/v1',
    supportsRealtimeLiveCall: false,
    realtimeEndpointNote:
      'Ollama uses HTTP chat completions — Push-to-Talk Voice Mode active (Whisper STT -> Ollama -> On-device TTS).',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI (Optional Paid)',
    model: 'gpt-realtime',
    baseUrl: 'https://api.openai.com/v1',
    supportsRealtimeLiveCall: true,
    realtimeEndpointNote:
      'Optional paid route: supports OpenAI Realtime Live Call or Push-to-Talk Voice Mode.',
  },
  grok: {
    id: 'grok',
    label: 'xAI Grok (Optional Paid)',
    model: 'grok-3-mini',
    baseUrl: 'https://api.x.ai/v1',
    supportsRealtimeLiveCall: true,
    realtimeEndpointNote:
      'Optional paid route: supports xAI Grok Voice Live Call or Push-to-Talk Voice Mode.',
  },
};

function keychainServiceFor(provider: VoiceProviderId): string {
  return `com.mazharansari.locallab.key.${provider}`;
}

interface ProviderStoreState {
  activeProvider: VoiceProviderId;
  modelsByProvider: Record<VoiceProviderId, string>;
  ollamaBaseUrl: string;
  hasKeyByProvider: Record<VoiceProviderId, boolean>;
  ttsAutoSpeak: boolean;

  setActiveProvider: (provider: VoiceProviderId) => void;
  setProviderModel: (provider: VoiceProviderId, model: string) => void;
  setOllamaBaseUrl: (url: string) => void;
  setTtsAutoSpeak: (enabled: boolean) => void;
  saveApiKey: (provider: VoiceProviderId, key: string) => Promise<void>;
  getApiKey: (provider: VoiceProviderId) => Promise<string | null>;
  clearApiKey: (provider: VoiceProviderId) => Promise<void>;
  refreshKeyFlags: () => Promise<void>;
}

export const useProviderStore = create<ProviderStoreState>()(
  persist(
    (set, get) => ({
      activeProvider: 'local',
      modelsByProvider: {
        local: 'Local GGUF',
        gemini: 'gemini-4-live',
        openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
        groq: 'llama-3.3-70b-versatile',
        ollama: 'llama3.2',
        openai: 'gpt-realtime',
        grok: 'grok-3-mini',
      },
      ollamaBaseUrl: 'http://192.168.1.10:11434/v1',
      hasKeyByProvider: {
        local: true,
        gemini: false,
        openrouter: false,
        groq: false,
        ollama: true,
        openai: false,
        grok: false,
      },
      ttsAutoSpeak: true,

      setActiveProvider: activeProvider => set({ activeProvider }),
      setProviderModel: (provider, model) =>
        set(s => ({
          modelsByProvider: { ...s.modelsByProvider, [provider]: model },
        })),
      setOllamaBaseUrl: ollamaBaseUrl => set({ ollamaBaseUrl }),
      setTtsAutoSpeak: ttsAutoSpeak => set({ ttsAutoSpeak }),

      saveApiKey: async (provider, key) => {
        const trimmed = key.trim();
        if (!trimmed) {
          await get().clearApiKey(provider);
          return;
        }
        await Keychain.setGenericPassword(provider, trimmed, {
          service: keychainServiceFor(provider),
        });
        set(s => ({
          hasKeyByProvider: { ...s.hasKeyByProvider, [provider]: true },
        }));
      },

      getApiKey: async provider => {
        if (provider === 'local' || provider === 'ollama') return null;
        try {
          const creds = await Keychain.getGenericPassword({
            service: keychainServiceFor(provider),
          });
          return creds ? creds.password : null;
        } catch {
          return null;
        }
      },

      clearApiKey: async provider => {
        try {
          await Keychain.resetGenericPassword({
            service: keychainServiceFor(provider),
          });
        } catch {}
        set(s => ({
          hasKeyByProvider: { ...s.hasKeyByProvider, [provider]: false },
        }));
      },

      refreshKeyFlags: async () => {
        const providers: VoiceProviderId[] = [
          'gemini',
          'openrouter',
          'groq',
          'openai',
          'grok',
        ];
        const next = { ...get().hasKeyByProvider };
        for (const p of providers) {
          const k = await get().getApiKey(p);
          next[p] = !!k;
        }
        set({ hasKeyByProvider: next });
      },
    }),
    {
      name: 'locallab-providers-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        activeProvider: state.activeProvider,
        modelsByProvider: state.modelsByProvider,
        ollamaBaseUrl: state.ollamaBaseUrl,
        hasKeyByProvider: state.hasKeyByProvider,
        ttsAutoSpeak: state.ttsAutoSpeak,
      }),
    },
  ),
);
