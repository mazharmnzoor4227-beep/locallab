import { describe, expect, it } from '@jest/globals';
import { PROVIDER_CATALOG, useProviderStore } from '../src/stores/providerStore';
import { useImageStudioStore } from '../src/stores/imageStudioStore';
import { DEFAULT_INFERENCE_SETTINGS, useSettingsStore } from '../src/stores/settingsStore';

describe('Voice two-tier capability, Image Studio & Settings', () => {
  it('enforces two-tier voice rule: Gemini Live is realtime, OpenRouter/Groq/Ollama/local are PTT', () => {
    expect(PROVIDER_CATALOG.gemini.supportsRealtimeLiveCall).toBe(true);
    expect(PROVIDER_CATALOG.gemini.model).toBe('gemini-4-live');
    expect(PROVIDER_CATALOG.openai.supportsRealtimeLiveCall).toBe(true);
    expect(PROVIDER_CATALOG.grok.supportsRealtimeLiveCall).toBe(true);

    expect(PROVIDER_CATALOG.openrouter.supportsRealtimeLiveCall).toBe(false);
    expect(PROVIDER_CATALOG.openrouter.realtimeEndpointNote.toLowerCase()).toContain('push-to-talk');
    expect(PROVIDER_CATALOG.groq.supportsRealtimeLiveCall).toBe(false);
    expect(PROVIDER_CATALOG.ollama.supportsRealtimeLiveCall).toBe(false);
    expect(PROVIDER_CATALOG.local.supportsRealtimeLiveCall).toBe(false);

    expect(useProviderStore.getState().activeProvider).toBe('local');
  });

  it('keeps at most 12 recent results in Image Studio strip', () => {
    const store = useImageStudioStore.getState();
    store.clearResults();
    for (let i = 0; i < 15; i++) {
      store.addResult({
        id: `img-${i}`,
        tool: 'generate',
        path: `/mock/${i}.png`,
        width: 512,
        height: 512,
        createdAt: Date.now() + i,
      });
    }
    const items = useImageStudioStore.getState().results;
    expect(items.length).toBe(12);
    expect(items[0].id).toBe('img-14');
  });

  it('updates and resets inference & appearance settings cleanly', () => {
    const store = useSettingsStore.getState();
    store.updateInference({ temperature: 1.2, maxTokens: 2048 });
    expect(useSettingsStore.getState().inference.temperature).toBe(1.2);
    store.resetInferenceDefaults();
    expect(useSettingsStore.getState().inference).toEqual(DEFAULT_INFERENCE_SETTINGS);

    store.setThemeMode('light');
    expect(useSettingsStore.getState().themeMode).toBe('light');
    store.setThemeMode('dark');
  });
});
