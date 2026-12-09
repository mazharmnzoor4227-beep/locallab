import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StudioResultItem } from '../types';

const MAX_GALLERY_ITEMS = 12;

interface ImageStudioStoreState {
  results: StudioResultItem[];
  addResult: (item: StudioResultItem) => void;
  removeResult: (id: string) => void;
  clearResults: () => void;
}

export const useImageStudioStore = create<ImageStudioStoreState>()(
  persist(
    set => ({
      results: [],
      addResult: item =>
        set(s => ({
          results: [item, ...s.results.filter(r => r.id !== item.id)].slice(
            0,
            MAX_GALLERY_ITEMS,
          ),
        })),
      removeResult: id =>
        set(s => ({ results: s.results.filter(r => r.id !== id) })),
      clearResults: () => set({ results: [] }),
    }),
    {
      name: 'locallab-image-studio-v1',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
