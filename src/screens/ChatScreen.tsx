import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { launchImageLibrary } from 'react-native-image-picker';
import Clipboard from '@react-native-clipboard/clipboard';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { getCatalogModelById } from '../services/catalogService';
import { localChatEngine } from '../services/localChatEngine';
import { ttsService } from '../services/ttsService';
import { formatMbOrGb } from '../services/ramTier';
import { useChatStore } from '../stores/chatStore';
import { useModelStore } from '../stores/modelStore';
import type { ChatAttachment, ChatMessage } from '../types';
import { KeylineIcon } from '../components/icons/KeylineIcon';
import { MessageBubble } from '../components/chat/MessageBubble';
import { ModelSwitcherModal } from '../components/chat/ModelSwitcherModal';
import { ChatHistoryModal } from '../components/chat/ChatHistoryModal';
import { StatusBanner } from '../components/ui/StatusBanner';
import { PressableScale } from '../components/ui/PressableScale';
import { generateId } from '../utils/generateId';

export const ChatScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const initialModelId: string =
    route.params?.modelId ||
    useModelStore.getState().activeChatModelId ||
    '';

  const [modelId, setModelId] = useState<string>(initialModelId);
  const [sessionId, setSessionId] = useState<string>(() => {
    const requestedSession = route.params?.sessionId;
    if (requestedSession) return requestedSession;
    const cat = getCatalogModelById(initialModelId);
    return useChatStore
      .getState()
      .getOrCreateSession(initialModelId, cat?.category === 'vision').id;
  });

  const installedModels = useModelStore(s => s.installedModels);
  const loadedModelId = useModelStore(s => s.loadedModelId);
  const loadingModelId = useModelStore(s => s.loadingModelId);
  const setActiveChatModelId = useModelStore(s => s.setActiveChatModelId);

  const sessions = useChatStore(s => s.sessions);
  const createSession = useChatStore(s => s.createSession);
  const setActiveSession = useChatStore(s => s.setActiveSession);
  const addMessage = useChatStore(s => s.addMessage);
  const updateMessage = useChatStore(s => s.updateMessage);
  const deleteMessage = useChatStore(s => s.deleteMessage);
  const truncateFromMessage = useChatStore(s => s.truncateFromMessage);

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [micState, setMicState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [historyVisible, setHistoryVisible] = useState(false);

  const listRef = useRef<FlatList<ChatMessage>>(null);

  const catalogModel = getCatalogModelById(modelId);
  const installed = installedModels[modelId];
  const isVisionModel = catalogModel?.category === 'vision';

  const session = useMemo(
    () => sessions.find(s => s.id === sessionId),
    [sessions, sessionId],
  );
  const messages = session?.messages ?? [];

  const loadCurrentModel = useCallback(async () => {
    if (!modelId || !installed) return;
    setLoadError(null);
    try {
      await localChatEngine.ensureModelLoaded(modelId);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load model into memory.');
    }
  }, [modelId, installed]);

  useEffect(() => {
    setActiveChatModelId(modelId);
    loadCurrentModel();
  }, [modelId, setActiveChatModelId, loadCurrentModel]);

  const handleSwitchModel = (nextModelId: string) => {
    if (isStreaming) {
      localChatEngine.stopGeneration();
    }
    const cat = getCatalogModelById(nextModelId);
    const nextSess = useChatStore
      .getState()
      .getOrCreateSession(nextModelId, cat?.category === 'vision');
    setModelId(nextModelId);
    setSessionId(nextSess.id);
    setAttachments([]);
  };

  const handleNewChat = () => {
    if (isStreaming) localChatEngine.stopGeneration();
    const fresh = createSession(modelId, isVisionModel);
    setSessionId(fresh.id);
    setAttachments([]);
  };

  const handleSelectSession = (nextSessionId: string) => {
    setActiveSession(modelId, nextSessionId);
    setSessionId(nextSessionId);
  };

  const runAssistantTurn = async (historyForRun: ChatMessage[]) => {
    const assistantMsg = addMessage(sessionId, {
      role: 'assistant',
      content: '',
      reasoning: '',
    });
    setIsStreaming(true);
    setStreamingMsgId(assistantMsg.id);
    setLoadError(null);

    await localChatEngine.generateReply({
      modelId,
      history: historyForRun,
      onToken: (text, reasoning) => {
        updateMessage(sessionId, assistantMsg.id, {
          content: text,
          reasoning,
        });
      },
      onDone: (finalText, finalReasoning, tps) => {
        updateMessage(sessionId, assistantMsg.id, {
          content: finalText || '(No response generated)',
          reasoning: finalReasoning,
          tokensPerSecond: tps,
        });
        setIsStreaming(false);
        setStreamingMsgId(null);
      },
      onError: err => {
        updateMessage(sessionId, assistantMsg.id, {
          error: err.message || 'Generation failed.',
        });
        setIsStreaming(false);
        setStreamingMsgId(null);
      },
    });
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && attachments.length === 0) || isStreaming) return;
    if (!installed) {
      Alert.alert('Model not downloaded', 'Download this model in the Store first.');
      return;
    }

    const userMsg = addMessage(sessionId, {
      role: 'user',
      content: text,
      attachments: attachments.length > 0 ? [...attachments] : undefined,
    });
    if (!overrideText) setInput('');
    setAttachments([]);

    const updatedHistory = [...messages, userMsg];
    await runAssistantTurn(updatedHistory);
  };

  const handleStop = () => {
    localChatEngine.stopGeneration();
    setIsStreaming(false);
    setStreamingMsgId(null);
  };

  const handleAttachImage = async () => {
    if (!isVisionModel) return;
    const res = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
    });
    const asset = res.assets?.[0];
    if (!asset?.uri) return;
    setAttachments(prev => [
      ...prev,
      {
        id: generateId(),
        uri: asset.uri!,
        path: asset.uri!,
        mimeType: asset.type || 'image/jpeg',
        width: asset.width,
        height: asset.height,
      },
    ]);
  };

  const handleMicPress = async () => {
    if (micState === 'transcribing') return;
    if (micState === 'idle') {
      if (!localChatEngine.isWhisperInstalled()) {
        Alert.alert(
          'Whisper Tiny needed',
          'Download "Whisper Tiny (Speech-to-Text)" from the Voice category in the Store to dictate offline.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Go to Store',
              onPress: () => navigation.navigate('Main', { screen: 'StoreTab' }),
            },
          ],
        );
        return;
      }
      try {
        await localChatEngine.startMicRecording();
        setMicState('recording');
      } catch (err: any) {
        Alert.alert('Mic error', err?.message || 'Could not start recording.');
      }
    } else if (micState === 'recording') {
      setMicState('transcribing');
      try {
        const transcript = await localChatEngine.stopAndTranscribe();
        if (transcript) {
          setInput(prev => (prev ? `${prev} ${transcript}` : transcript));
        } else {
          Alert.alert('No speech heard', 'Try speaking a bit closer to the microphone.');
        }
      } catch (err: any) {
        Alert.alert('Transcription failed', err?.message || 'Could not transcribe audio.');
      } finally {
        setMicState('idle');
      }
    }
  };

  const handleLongPressMessage = (msg: ChatMessage) => {
    const actions: Array<{ text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }> = [
      {
        text: 'Copy',
        onPress: () => Clipboard.setString(msg.content || ''),
      },
    ];
    if (msg.role === 'assistant' && msg.content) {
      actions.push({
        text: 'Read aloud (On-device TTS)',
        onPress: () => {
          ttsService.speak(msg.content).catch(() => {});
        },
      });
    }
    actions.push(
      {
        text: 'Regenerate',
        onPress: async () => {
          if (isStreaming) return;
          const isAssistant = msg.role === 'assistant';
          const kept = truncateFromMessage(sessionId, msg.id, isAssistant);
          if (kept.length > 0) {
            await runAssistantTurn(kept);
          }
        },
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteMessage(sessionId, msg.id),
      },
      { text: 'Cancel', style: 'cancel' },
    );
    Alert.alert('Message actions', undefined, actions);
  };

  const sizeLabel = installed
    ? formatMbOrGb(installed.sizeBytes)
    : catalogModel
    ? `${catalogModel.sizeMb} MB`
    : '';

  const examplePrompts =
    catalogModel?.examplePrompts && catalogModel.examplePrompts.length > 0
      ? catalogModel.examplePrompts
      : [
          'Explain how on-device AI works without internet.',
          'Write a clean Python function to sort a list of dicts.',
          'Help me draft a clear, concise message.',
        ];

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header below status bar */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 10,
            backgroundColor: colors.bg,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <PressableScale
          onPress={() => navigation.goBack()}
          hitSlop={10}
          accessibilityLabel="Back"
          style={[
            styles.headerIconBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <KeylineIcon name="arrow-left" size={19} color={colors.text} />
        </PressableScale>

        <TouchableOpacity
          onPress={() => setSwitcherVisible(true)}
          style={styles.modelTitleBtn}
          accessibilityRole="button"
          accessibilityLabel="Switch model"
        >
          <View style={styles.modelTitleRow}>
            <Text
              style={[type.section, { color: colors.text, flexShrink: 1 }]}
              numberOfLines={1}
            >
              {catalogModel?.name || modelId}
            </Text>
            <KeylineIcon name="chevron-down" size={16} color={colors.textSecondary} />
          </View>
          <Text style={[type.caption, { color: colors.textSecondary }]} numberOfLines={1}>
            {sizeLabel} ·{' '}
            {loadingModelId === modelId
              ? 'Loading…'
              : loadedModelId === modelId
              ? 'Loaded in RAM'
              : 'Tap to switch'}
          </Text>
        </TouchableOpacity>

        <PressableScale
          onPress={() => navigation.navigate('VoiceCall')}
          hitSlop={8}
          accessibilityLabel="Voice and Live Call"
          style={[
            styles.headerIconBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <KeylineIcon name="phone" size={18} color={colors.text} />
        </PressableScale>

        <PressableScale
          onPress={handleNewChat}
          hitSlop={8}
          accessibilityLabel="New chat"
          style={[
            styles.headerIconBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <KeylineIcon name="plus" size={19} color={colors.text} />
        </PressableScale>

        <PressableScale
          onPress={() => setHistoryVisible(true)}
          hitSlop={8}
          accessibilityLabel="Chat history"
          style={[
            styles.headerIconBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <KeylineIcon name="history" size={19} color={colors.text} />
        </PressableScale>
      </View>

      {loadingModelId === modelId && (
        <View
          style={[
            styles.statusStrip,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={[type.caption, { color: colors.textSecondary }]}>
            Loading {catalogModel?.name || 'model'} into memory…
          </Text>
        </View>
      )}

      {!!loadError && (
        <View style={{ padding: 12 }}>
          <StatusBanner message={loadError} onRetry={loadCurrentModel} />
        </View>
      )}

      {/* Message List or Empty State */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.messagesContent,
          messages.length === 0 && styles.emptyContainer,
        ]}
        onContentSizeChange={() => {
          if (messages.length > 0) {
            listRef.current?.scrollToEnd({ animated: true });
          }
        }}
        renderItem={({ item }) => (
          <MessageBubble
            message={item}
            isStreaming={isStreaming && item.id === streamingMsgId}
            onLongPress={handleLongPressMessage}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <View
              style={[
                styles.emptyIcon,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <KeylineIcon
                name={catalogModel?.category === 'coding' ? 'code' : 'sparkles'}
                size={24}
                color={colors.accent}
              />
            </View>
            <Text style={[type.title, { color: colors.text, textAlign: 'center' }]}>
              {catalogModel?.name || 'Local Model'}
            </Text>
            <Text
              style={[
                type.secondary,
                { color: colors.textSecondary, textAlign: 'center', marginTop: 6 },
              ]}
            >
              {catalogModel?.whyThisModel || catalogModel?.description}
            </Text>

            <View style={styles.promptsWrap}>
              {examplePrompts.slice(0, 3).map((prompt, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => handleSend(prompt)}
                  style={[
                    styles.promptCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[type.secondary, { color: colors.text }]} numberOfLines={2}>
                    {prompt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
      />

      {/* Composer */}
      <View
        style={[
          styles.composerWrap,
          {
            paddingBottom: Math.max(insets.bottom, 10),
            backgroundColor: colors.bg,
            borderTopColor: colors.border,
          },
        ]}
      >
        {attachments.length > 0 && (
          <View style={styles.attPreviewRow}>
            {attachments.map(att => (
              <View key={att.id} style={styles.attItem}>
                <Image source={{ uri: att.uri }} style={styles.attThumb} />
                <TouchableOpacity
                  onPress={() =>
                    setAttachments(prev => prev.filter(a => a.id !== att.id))
                  }
                  style={[styles.attRemove, { backgroundColor: colors.bg }]}
                >
                  <KeylineIcon name="x" size={12} color={colors.text} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View
          style={[
            styles.composerBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {isVisionModel && (
            <TouchableOpacity
              onPress={handleAttachImage}
              hitSlop={8}
              style={styles.composerIconBtn}
              accessibilityLabel="Attach image"
            >
              <KeylineIcon name="paperclip" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}

          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={
              micState === 'recording'
                ? 'Listening… tap mic to stop'
                : micState === 'transcribing'
                ? 'Transcribing speech…'
                : 'Message offline…'
            }
            placeholderTextColor={colors.textMuted}
            multiline
            style={[type.body, styles.input, { color: colors.text }]}
          />

          <TouchableOpacity
            onPress={handleMicPress}
            hitSlop={8}
            style={[
              styles.composerIconBtn,
              micState === 'recording' && {
                backgroundColor: colors.dangerMuted,
                borderRadius: 999,
              },
            ]}
            accessibilityLabel="Voice dictation"
          >
            {micState === 'transcribing' ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <KeylineIcon
                name="mic"
                size={20}
                color={micState === 'recording' ? colors.danger : colors.textSecondary}
              />
            )}
          </TouchableOpacity>

          {isStreaming ? (
            <PressableScale
              onPress={handleStop}
              style={[styles.sendBtn, { backgroundColor: colors.danger }]}
              accessibilityLabel="Stop generation"
            >
              <KeylineIcon name="stop" size={16} color="#FFFFFF" />
            </PressableScale>
          ) : (
            <PressableScale
              onPress={() => handleSend()}
              disabled={!input.trim() && attachments.length === 0}
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    input.trim() || attachments.length > 0
                      ? colors.accent
                      : colors.surfaceElevated,
                },
              ]}
              accessibilityLabel="Send"
            >
              <KeylineIcon
                name="send"
                size={17}
                color={
                  input.trim() || attachments.length > 0
                    ? colors.accentText
                    : colors.textMuted
                }
              />
            </PressableScale>
          )}
        </View>
      </View>

      <ModelSwitcherModal
        visible={switcherVisible}
        currentModelId={modelId}
        onSelect={handleSwitchModel}
        onClose={() => setSwitcherVisible(false)}
      />

      <ChatHistoryModal
        visible={historyVisible}
        modelId={modelId}
        activeSessionId={sessionId}
        onSelectSession={handleSelectSession}
        onClose={() => setHistoryVisible(false)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelTitleBtn: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
  },
  modelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  messagesContent: {
    paddingVertical: 12,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  emptyBox: {
    alignItems: 'center',
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  promptsWrap: {
    width: '100%',
    gap: 8,
    marginTop: 20,
  },
  promptCard: {
    padding: 12,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
  },
  composerWrap: {
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  attPreviewRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  attItem: {
    position: 'relative',
  },
  attThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
  },
  attRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  composerIconBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
