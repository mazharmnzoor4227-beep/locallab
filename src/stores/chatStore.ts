import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';
import { NativeModules } from 'react-native';
import type { ChatAttachment, ChatMessage, ChatSession } from '../types';
import { getCatalogModelById } from '../services/catalogService';
import { generateId } from '../utils/generateId';

const { MediaShareModule } = NativeModules;

interface ChatStoreState {
  sessions: ChatSession[];
  activeSessionByModel: Record<string, string>;

  createSession: (modelId: string, isVision?: boolean) => ChatSession;
  getOrCreateSession: (modelId: string, isVision?: boolean) => ChatSession;
  setActiveSession: (modelId: string, sessionId: string) => void;
  addMessage: (
    sessionId: string,
    msg: Omit<ChatMessage, 'id' | 'createdAt'>,
  ) => ChatMessage;
  updateMessage: (
    sessionId: string,
    messageId: string,
    patch: Partial<ChatMessage>,
  ) => void;
  deleteMessage: (sessionId: string, messageId: string) => void;
  truncateFromMessage: (sessionId: string, messageId: string, inclusive: boolean) => ChatMessage[];
  deleteSession: (sessionId: string) => void;
  exportSessionTxt: (sessionId: string) => Promise<string>;
}

function buildTitle(content: string): string {
  const clean = content.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New chat';
  return clean.length > 44 ? `${clean.slice(0, 44)}…` : clean;
}

export const useChatStore = create<ChatStoreState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionByModel: {},

      createSession: (modelId, isVision) => {
        const now = Date.now();
        const session: ChatSession = {
          id: generateId(),
          modelId,
          title: 'New chat',
          messages: [],
          createdAt: now,
          updatedAt: now,
          isVision,
        };
        set(s => ({
          sessions: [session, ...s.sessions],
          activeSessionByModel: {
            ...s.activeSessionByModel,
            [modelId]: session.id,
          },
        }));
        return session;
      },

      getOrCreateSession: (modelId, isVision) => {
        const state = get();
        const activeId = state.activeSessionByModel[modelId];
        const existing =
          (activeId && state.sessions.find(s => s.id === activeId)) ||
          state.sessions.find(s => s.modelId === modelId);
        if (existing) return existing;
        return state.createSession(modelId, isVision);
      },

      setActiveSession: (modelId, sessionId) =>
        set(s => ({
          activeSessionByModel: {
            ...s.activeSessionByModel,
            [modelId]: sessionId,
          },
        })),

      addMessage: (sessionId, msg) => {
        const full: ChatMessage = {
          ...msg,
          id: generateId(),
          createdAt: Date.now(),
        };
        set(s => ({
          sessions: s.sessions.map(sess => {
            if (sess.id !== sessionId) return sess;
            const shouldTitle =
              sess.messages.length === 0 && msg.role === 'user';
            return {
              ...sess,
              title: shouldTitle ? buildTitle(msg.content) : sess.title,
              messages: [...sess.messages, full],
              updatedAt: Date.now(),
            };
          }),
        }));
        return full;
      },

      updateMessage: (sessionId, messageId, patch) =>
        set(s => ({
          sessions: s.sessions.map(sess => {
            if (sess.id !== sessionId) return sess;
            return {
              ...sess,
              messages: sess.messages.map(m =>
                m.id === messageId ? { ...m, ...patch } : m,
              ),
              updatedAt: Date.now(),
            };
          }),
        })),

      deleteMessage: (sessionId, messageId) =>
        set(s => ({
          sessions: s.sessions.map(sess => {
            if (sess.id !== sessionId) return sess;
            return {
              ...sess,
              messages: sess.messages.filter(m => m.id !== messageId),
              updatedAt: Date.now(),
            };
          }),
        })),

      truncateFromMessage: (sessionId, messageId, inclusive) => {
        let kept: ChatMessage[] = [];
        set(s => ({
          sessions: s.sessions.map(sess => {
            if (sess.id !== sessionId) return sess;
            const idx = sess.messages.findIndex(m => m.id === messageId);
            if (idx === -1) {
              kept = sess.messages;
              return sess;
            }
            kept = sess.messages.slice(0, inclusive ? idx : idx + 1);
            return {
              ...sess,
              messages: kept,
              updatedAt: Date.now(),
            };
          }),
        }));
        return kept;
      },

      deleteSession: sessionId =>
        set(s => {
          const remaining = s.sessions.filter(sess => sess.id !== sessionId);
          const nextActive = { ...s.activeSessionByModel };
          for (const [mId, sId] of Object.entries(nextActive)) {
            if (sId === sessionId) delete nextActive[mId];
          }
          return { sessions: remaining, activeSessionByModel: nextActive };
        }),

      exportSessionTxt: async sessionId => {
        const sess = get().sessions.find(s => s.id === sessionId);
        if (!sess) throw new Error('Chat session not found');
        const modelName = getCatalogModelById(sess.modelId)?.name ?? sess.modelId;
        const lines: string[] = [
          `LocalLab Chat Export`,
          `Model: ${modelName}`,
          `Title: ${sess.title}`,
          `Date: ${new Date(sess.createdAt).toLocaleString()}`,
          `========================================`,
          '',
        ];
        for (const m of sess.messages) {
          const who = m.role === 'user' ? 'You' : 'Assistant';
          const time = new Date(m.createdAt).toLocaleTimeString();
          lines.push(`[${who} — ${time}]`);
          if (m.reasoning) {
            lines.push(`<Reasoning>\n${m.reasoning}\n</Reasoning>`);
          }
          lines.push(m.content || '(empty)');
          lines.push('');
        }
        const dir = `${RNFS.DocumentDirectoryPath}/exports`;
        await RNFS.mkdir(dir);
        const safeName = sess.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'chat';
        const outPath = `${dir}/locallab-${safeName}-${sess.id.slice(0, 6)}.txt`;
        await RNFS.writeFile(outPath, lines.join('\n'), 'utf8');
        if (MediaShareModule?.shareFile) {
          await MediaShareModule.shareFile(outPath, 'text/plain');
        }
        return outPath;
      },
    }),
    {
      name: 'locallab-chats-v1',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export type { ChatAttachment };
