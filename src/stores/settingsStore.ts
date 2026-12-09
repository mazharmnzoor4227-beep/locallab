import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FontSizeOption, InferenceSettings, ThemeMode } from '../types';

export const DEFAULT_INFERENCE_SETTINGS: InferenceSettings = {
  temperature: 0.7,
  maxTokens: 1024,
  contextLength: 4096,
  threads: 0, // 0 = auto
};

interface SettingsState {
  themeMode: ThemeMode;
  fontSize: FontSizeOption;
  inference: InferenceSettings;
  setThemeMode: (mode: ThemeMode) => void;
  setFontSize: (size: FontSizeOption) => void;
  updateInference: (patch: Partial<InferenceSettings>) => void;
  resetInferenceDefaults: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({
      themeMode: 'dark',
      fontSize: 'medium',
      inference: DEFAULT_INFERENCE_SETTINGS,
      setThemeMode: themeMode => set({ themeMode }),
      setFontSize: fontSize => set({ fontSize }),
      updateInference: patch =>
        set(s => ({ inference: { ...s.inference, ...patch } })),
      resetInferenceDefaults: () => set({ inference: DEFAULT_INFERENCE_SETTINGS }),
    }),
    {
      name: 'locallab-settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
