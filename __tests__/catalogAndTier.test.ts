import { describe, expect, it } from '@jest/globals';
import { ramBytesToTier } from '../src/services/ramTier';
import {
  filterCatalogModels,
  getAllCatalogModels,
} from '../src/services/catalogService';
import { useChatStore } from '../src/stores/chatStore';

describe('LocalLab RAM tiering & Model Store catalog', () => {
  it('maps real device total RAM bytes to 2/4/6/8 GB tiers', () => {
    const GB = 1024 * 1024 * 1024;
    expect(ramBytesToTier(2 * GB)).toBe(2);
    expect(ramBytesToTier(3.7 * GB)).toBe(4);
    expect(ramBytesToTier(5.6 * GB)).toBe(6);
    expect(ramBytesToTier(7.6 * GB)).toBe(8);
  });

  it('hides 7B/8B models on 4 GB phones and recommends LFM3 1.7B first', () => {
    const models4gb = filterCatalogModels({
      tier: 4,
      showAllTiers: false,
      category: 'chat',
      query: '',
    });
    expect(models4gb[0].id).toBe('LiquidAI/LFM3-1.7B-GGUF');
    expect(models4gb.some(m => /-7B-|-8B-/.test(m.id))).toBe(false);
  });

  it('includes 7B/8B and Moondream2 on 8 GB phones and has zero video category', () => {
    const all = getAllCatalogModels();
    expect(all.some(m => (m.category as string) === 'video')).toBe(false);

    const models8gb = filterCatalogModels({
      tier: 8,
      showAllTiers: false,
      category: 'all',
      query: '',
    });
    expect(models8gb.some(m => m.id === 'bartowski/Qwen2.5-7B-Instruct-GGUF')).toBe(true);
    expect(models8gb.some(m => m.id === 'ggml-org/moondream2-20250414-GGUF')).toBe(true);
  });

  it('creates, titles, updates, and deletes per-model chat sessions', () => {
    const store = useChatStore.getState();
    const sess = store.createSession('LiquidAI/LFM3-1.7B-GGUF', false);
    expect(sess.modelId).toBe('LiquidAI/LFM3-1.7B-GGUF');
    const userMsg = store.addMessage(sess.id, {
      role: 'user',
      content: 'Explain local AI in two sentences',
    });
    const updated = useChatStore.getState().sessions.find(s => s.id === sess.id);
    expect(updated?.title).toBe('Explain local AI in two sentences');
    expect(updated?.messages.length).toBe(1);
    store.deleteMessage(sess.id, userMsg.id);
    expect(useChatStore.getState().sessions.find(s => s.id === sess.id)?.messages.length).toBe(0);
    store.deleteSession(sess.id);
    expect(useChatStore.getState().sessions.some(s => s.id === sess.id)).toBe(false);
  });
});
