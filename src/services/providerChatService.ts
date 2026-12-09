import { localChatEngine } from './localChatEngine';
import { PROVIDER_CATALOG, useProviderStore } from '../stores/providerStore';
import { useModelStore } from '../stores/modelStore';
import type { ChatMessage, VoiceProviderId } from '../types';

export async function generateProviderReply(opts: {
  provider: VoiceProviderId;
  model: string;
  localModelId?: string | null;
  history: ChatMessage[];
  onToken: (accumulated: string, reasoning: string) => void;
  onDone: (finalText: string, finalReasoning: string, tps?: number) => void;
  onError: (err: Error) => void;
}): Promise<void> {
  if (opts.provider === 'local') {
    const installed = useModelStore.getState().installedModels;
    const targetId =
      opts.localModelId && installed[opts.localModelId]
        ? opts.localModelId
        : Object.keys(installed).find(
            id =>
              !id.includes('whisper') &&
              !id.includes('RMBG') &&
              !id.includes('u2netp') &&
              !id.includes('ESRGAN') &&
              !id.includes('sd-mnn') &&
              !id.includes('piper'),
          );
    if (!targetId) {
      opts.onError(
        new Error('No on-device chat model downloaded. Download one in the Store.'),
      );
      return;
    }
    await localChatEngine.generateReply({
      modelId: targetId,
      history: opts.history,
      onToken: opts.onToken,
      onDone: opts.onDone,
      onError: opts.onError,
    });
    return;
  }

  try {
    const store = useProviderStore.getState();
    const apiKey = await store.getApiKey(opts.provider);
    if (opts.provider !== 'ollama' && !apiKey) {
      throw new Error(
        `No API key saved for ${PROVIDER_CATALOG[opts.provider].label}. Add your key in Settings -> Provider Keys.`,
      );
    }

    if (opts.provider === 'gemini') {
      const modelName =
        opts.model === 'gemini-4-live' ? 'gemini-2.5-flash' : opts.model;
      const contents = opts.history
        .filter(m => m.role !== 'system')
        .map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName,
        )}:generateContent?key=${encodeURIComponent(apiKey!)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents }),
        },
      );
      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`Gemini error (${resp.status}): ${txt.slice(0, 180)}`);
      }
      const data = await resp.json();
      const reply =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p.text || '')
          .join('') || '';
      opts.onToken(reply, '');
      opts.onDone(reply, '');
      return;
    }

    const baseUrl =
      opts.provider === 'ollama'
        ? store.ollamaBaseUrl.replace(/\/+$/, '')
        : PROVIDER_CATALOG[opts.provider].baseUrl!;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    if (opts.provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://github.com/mazharmnzoor4227-beep/locallab';
      headers['X-Title'] = 'LocalLab';
    }

    const messages = opts.history.map(m => ({
      role: m.role,
      content: m.content,
    }));

    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: opts.model,
        messages,
        temperature: 0.7,
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(
        `${PROVIDER_CATALOG[opts.provider].label} error (${resp.status}): ${txt.slice(0, 180)}`,
      );
    }
    const data = await resp.json();
    const reply = data?.choices?.[0]?.message?.content || '';
    opts.onToken(reply, '');
    opts.onDone(reply, '');
  } catch (err: any) {
    opts.onError(err instanceof Error ? err : new Error(String(err)));
  }
}

/**
 * Fallback STT ONLY when on-device Whisper Tiny is not downloaded and a Groq/OpenAI
 * key is configured. On-device Whisper always runs first.
 */
export async function transcribeWithProviderFallback(
  audioPath: string,
  provider: VoiceProviderId,
): Promise<string | null> {
  if (provider !== 'groq' && provider !== 'openai') return null;
  const apiKey = await useProviderStore.getState().getApiKey(provider);
  if (!apiKey) return null;

  const base = PROVIDER_CATALOG[provider].baseUrl!;
  const model = provider === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1';
  const form = new FormData();
  form.append('file', {
    uri: audioPath.startsWith('file://') ? audioPath : `file://${audioPath}`,
    type: 'audio/wav',
    name: 'speech.wav',
  } as any);
  form.append('model', model);

  const resp = await fetch(`${base}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!resp.ok) return null;
  const json = await resp.json();
  return (json?.text || '').trim() || null;
}
