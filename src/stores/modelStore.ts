import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  InstalledModelRecord,
  ModelDownloadState,
  RamTier,
} from '../types';

interface ModelStoreState {
  installedModels: Record<string, InstalledModelRecord>;
  downloads: Record<string, ModelDownloadState>;
  activeChatModelId: string | null;
  loadedModelId: string | null;
  loadedModelContext: number | null;
  loadingModelId: string | null;
  detectedRamGb: number;
  detectedTier: RamTier;
  showAllTiers: boolean;

  setDetectedRam: (rawGb: number, tier: RamTier) => void;
  setShowAllTiers: (show: boolean) => void;
  setActiveChatModelId: (id: string | null) => void;
  setLoadedModel: (id: string | null) => void;
  setLoadedModelContext: (ctx: number | null) => void;
  setLoadingModelId: (id: string | null) => void;
  setDownloadState: (modelId: string, state: ModelDownloadState) => void;
  clearDownloadState: (modelId: string) => void;
  markInstalled: (record: InstalledModelRecord) => void;
  removeInstalled: (modelId: string) => void;
  clearAllInstalled: () => void;
}

export const useModelStore = create<ModelStoreState>()(
  persist(
    set => ({
      installedModels: {},
      downloads: {},
      activeChatModelId: null,
      loadedModelId: null,
      loadedModelContext: null,
      loadingModelId: null,
      detectedRamGb: 6,
      detectedTier: 6,
      showAllTiers: false,

      setDetectedRam: (detectedRamGb, detectedTier) =>
        set({ detectedRamGb, detectedTier }),
      setShowAllTiers: showAllTiers => set({ showAllTiers }),
      setActiveChatModelId: activeChatModelId => set({ activeChatModelId }),
      setLoadedModel: loadedModelId => set({ loadedModelId }),
      setLoadedModelContext: loadedModelContext => set({ loadedModelContext }),
      setLoadingModelId: loadingModelId => set({ loadingModelId }),
      setDownloadState: (modelId, state) =>
        set(s => ({ downloads: { ...s.downloads, [modelId]: state } })),
      clearDownloadState: modelId =>
        set(s => {
          const next = { ...s.downloads };
          delete next[modelId];
          return { downloads: next };
        }),
      markInstalled: record =>
        set(s => ({
          installedModels: { ...s.installedModels, [record.modelId]: record },
          activeChatModelId:
            s.activeChatModelId ??
            (record.modelId.includes('whisper') ||
            record.modelId.includes('RMBG') ||
            record.modelId.includes('u2netp') ||
            record.modelId.includes('ESRGAN') ||
            record.modelId.includes('sd-mnn') ||
            record.modelId.includes('piper')
              ? s.activeChatModelId
              : record.modelId),
        })),
      removeInstalled: modelId =>
        set(s => {
          const next = { ...s.installedModels };
          delete next[modelId];
          return {
            installedModels: next,
            activeChatModelId:
              s.activeChatModelId === modelId ? null : s.activeChatModelId,
            loadedModelId: s.loadedModelId === modelId ? null : s.loadedModelId,
          };
        }),
      clearAllInstalled: () =>
        set({
          installedModels: {},
          activeChatModelId: null,
          loadedModelId: null,
          loadedModelContext: null,
        }),
    }),
    {
      name: 'locallab-models-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        installedModels: state.installedModels,
        activeChatModelId: state.activeChatModelId,
        detectedRamGb: state.detectedRamGb,
        detectedTier: state.detectedTier,
      }),
    },
  ),
);
