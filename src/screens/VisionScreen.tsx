import React, { useMemo, useState } from 'react';
import {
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
import { useNavigation } from '@react-navigation/native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { getCatalogModelById } from '../services/catalogService';
import { downloadManagerBridge } from '../services/downloadManagerBridge';
import { localChatEngine } from '../services/localChatEngine';
import { useModelStore } from '../stores/modelStore';
import { useChatStore } from '../stores/chatStore';
import type { ChatAttachment, ChatMessage } from '../types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { AstryxButton } from '../components/ui/AstryxButton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { ModelCard } from '../components/store/ModelCard';
import { MessageBubble } from '../components/chat/MessageBubble';
import { KeylineIcon } from '../components/icons/KeylineIcon';
import { PressableScale } from '../components/ui/PressableScale';
import { generateId } from '../utils/generateId';

export const VisionScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  const installed = useModelStore(s => s.installedModels);
  const downloads = useModelStore(s => s.downloads);
  const detectedTier = useModelStore(s => s.detectedTier);

  const visionModelId = useMemo(() => {
    if (installed['ggml-org/moondream2-20250414-GGUF']) {
      return 'ggml-org/moondream2-20250414-GGUF';
    }
    if (installed['ggml-org/SmolVLM-500M-Instruct-GGUF']) {
      return 'ggml-org/SmolVLM-500M-Instruct-GGUF';
    }
    return null;
  }, [installed]);

  const recommendedCatalog = getCatalogModelById(
    detectedTier >= 8
      ? 'ggml-org/moondream2-20250414-GGUF'
      : 'ggml-org/SmolVLM-500M-Instruct-GGUF',
  );

  const sessions = useChatStore(s => s.sessions);
  const addMessage = useChatStore(s => s.addMessage);
  const updateMessage = useChatStore(s => s.updateMessage);

  const [sessionId, setSessionId] = useState<string>(() => {
    const id = visionModelId || 'ggml-org/SmolVLM-500M-Instruct-GGUF';
    return useChatStore.getState().getOrCreateSession(id, true).id;
  });

  const [selectedImage, setSelectedImage] = useState<ChatAttachment | null>(null);
  const [question, setQuestion] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);

  const messages = useMemo(
    () => sessions.find(s => s.id === sessionId)?.messages ?? [],
    [sessions, sessionId],
  );

  const pickPhoto = async (source: 'gallery' | 'camera') => {
    const res =
      source === 'camera'
        ? await launchCamera({ mediaType: 'photo' })
        : await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
    const asset = res.assets?.[0];
    if (!asset?.uri) return;
    setSelectedImage({
      id: generateId(),
      uri: asset.uri,
      path: asset.uri,
      mimeType: asset.type || 'image/jpeg',
      width: asset.width,
      height: asset.height,
    });
  };

  const askVision = async (promptOverride?: string) => {
    const q = (promptOverride ?? question).trim();
    if (!visionModelId || !q || isStreaming) return;
    const atts = selectedImage ? [selectedImage] : undefined;
    const userMsg = addMessage(sessionId, {
      role: 'user',
      content: q,
      attachments: atts,
    });
    if (!promptOverride) setQuestion('');

    const assistantMsg = addMessage(sessionId, {
      role: 'assistant',
      content: '',
    });
    setIsStreaming(true);
    setStreamingId(assistantMsg.id);

    await localChatEngine.generateReply({
      modelId: visionModelId,
      history: [...messages, userMsg],
      onToken: (text, reasoning) => {
        updateMessage(sessionId, assistantMsg.id, { content: text, reasoning });
      },
      onDone: (finalText, finalReasoning, tps) => {
        updateMessage(sessionId, assistantMsg.id, {
          content: finalText || '(No response)',
          reasoning: finalReasoning,
          tokensPerSecond: tps,
        });
        setIsStreaming(false);
        setStreamingId(null);
      },
      onError: err => {
        updateMessage(sessionId, assistantMsg.id, {
          error: err.message,
        });
        setIsStreaming(false);
        setStreamingId(null);
      },
    });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader
        title="Vision"
        subtitle={
          visionModelId
            ? getCatalogModelById(visionModelId)?.name
            : 'On-device image understanding'
        }
        onBack={() => navigation.goBack()}
      />

      {detectedTier < 6 && !visionModelId ? (
        <View style={styles.pad}>
          <StatusBanner
            variant="warning"
            message={`Vision models (SmolVLM-500M / Moondream2) require 6 GB+ RAM. Your phone was detected as ${detectedTier} GB tier.`}
          />
        </View>
      ) : !visionModelId ? (
        <View style={styles.pad}>
          <StatusBanner
            variant="info"
            message="Download a Vision model to ask questions about photos completely offline."
          />
          {recommendedCatalog && (
            <View style={{ marginTop: 12 }}>
              <ModelCard
                model={recommendedCatalog}
                tier={detectedTier}
                installed={installed[recommendedCatalog.id]}
                download={downloads[recommendedCatalog.id]}
                onPressCard={() => {}}
                onDownload={() =>
                  downloadManagerBridge.startModelDownload(recommendedCatalog)
                }
                onPause={() =>
                  downloadManagerBridge.pauseDownload(recommendedCatalog.id)
                }
                onResume={() =>
                  downloadManagerBridge.resumeDownload(recommendedCatalog.id)
                }
                onCancel={() =>
                  downloadManagerBridge.cancelDownload(recommendedCatalog.id)
                }
                onOpenOrLoad={() => {}}
                onDelete={() =>
                  downloadManagerBridge.deleteModel(recommendedCatalog.id)
                }
              />
            </View>
          )}
        </View>
      ) : (
        <>
          <View
            style={[
              styles.imageBar,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}
          >
            {selectedImage ? (
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.thumb}
                resizeMode="cover"
              />
            ) : (
              <View
                style={[
                  styles.thumbPlaceholder,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <KeylineIcon name="eye" size={20} color={colors.textMuted} />
              </View>
            )}
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[type.caption, { color: colors.textSecondary }]}>
                {selectedImage ? 'Photo attached — ask below' : 'Pick a photo to inspect'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <AstryxButton
                  label="Gallery"
                  icon="image"
                  variant="secondary"
                  compact
                  onPress={() => pickPhoto('gallery')}
                />
                <AstryxButton
                  label="Camera"
                  icon="camera"
                  variant="secondary"
                  compact
                  onPress={() => pickPhoto('camera')}
                />
              </View>
            </View>
          </View>

          <FlatList
            data={messages}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                isStreaming={isStreaming && item.id === streamingId}
                onLongPress={() => {}}
              />
            )}
            ListEmptyComponent={
              <View style={styles.promptsWrap}>
                {[
                  'What is in this photo?',
                  'Read any visible text or numbers in this image.',
                  'Describe the main objects and colors.',
                ].map((p, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => askVision(p)}
                    style={[
                      styles.promptCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[type.secondary, { color: colors.text }]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            }
          />

          <View
            style={[
              styles.composerWrap,
              {
                paddingBottom: Math.max(insets.bottom, 10),
                borderTopColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.composerBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <TextInput
                value={question}
                onChangeText={setQuestion}
                placeholder="Ask about this image…"
                placeholderTextColor={colors.textMuted}
                style={[type.body, styles.input, { color: colors.text }]}
              />
              {isStreaming ? (
                <PressableScale
                  onPress={() => {
                    localChatEngine.stopGeneration();
                    setIsStreaming(false);
                  }}
                  style={[styles.sendBtn, { backgroundColor: colors.danger }]}
                >
                  <KeylineIcon name="stop" size={16} color="#FFFFFF" />
                </PressableScale>
              ) : (
                <PressableScale
                  onPress={() => askVision()}
                  disabled={!question.trim()}
                  style={[
                    styles.sendBtn,
                    {
                      backgroundColor: question.trim()
                        ? colors.accent
                        : colors.surfaceElevated,
                    },
                  ]}
                >
                  <KeylineIcon
                    name="send"
                    size={16}
                    color={question.trim() ? '#FFFFFF' : colors.textMuted}
                  />
                </PressableScale>
              )}
            </View>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: ASTRYX_SPACING.page },
  imageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderBottomWidth: 1,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
  },
  thumbPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingVertical: 12,
    flexGrow: 1,
  },
  promptsWrap: {
    padding: ASTRYX_SPACING.page,
    gap: 8,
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
  composerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 4,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
