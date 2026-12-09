import React, { memo, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { ASTRYX_RADIUS, useTheme } from '../../theme';
import type { ChatMessage } from '../../types';
import { KeylineIcon } from '../icons/KeylineIcon';
import { MarkdownContent } from './MarkdownContent';
import { ReasoningBlock } from './ReasoningBlock';

interface Props {
  message: ChatMessage;
  isStreaming?: boolean;
  onLongPress: (message: ChatMessage) => void;
}

const BlinkingCursor: React.FC<{ color: string }> = ({ color }) => {
  const { reduceMotion } = useTheme();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.15, duration: 420, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 420, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      style={[styles.cursor, { backgroundColor: color, opacity }]}
    />
  );
};

export const MessageBubble: React.FC<Props> = memo(
  ({ message, isStreaming = false, onLongPress }) => {
    const { colors, type } = useTheme();
    const isUser = message.role === 'user';
    const [copiedAll, setCopiedAll] = useState(false);

    const handleCopyAnswer = () => {
      Clipboard.setString(message.content || '');
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    };

    return (
      <View style={[styles.row, isUser ? styles.rowUser : styles.rowAssistant]}>
        <TouchableOpacity
          activeOpacity={0.92}
          delayLongPress={280}
          onLongPress={() => onLongPress(message)}
          style={[
            styles.bubble,
            isUser
              ? [styles.userBubble, { backgroundColor: colors.userBubble }]
              : [
                  styles.assistantBubble,
                  {
                    backgroundColor: colors.assistantBubble,
                    borderColor: colors.border,
                  },
                ],
          ]}
        >
          {!isUser && !!message.reasoning && (
            <ReasoningBlock text={message.reasoning} streaming={isStreaming && !message.content} />
          )}

          {message.attachments && message.attachments.length > 0 && (
            <View style={styles.attachmentsRow}>
              {message.attachments.map(att => (
                <Image
                  key={att.id}
                  source={{ uri: att.uri }}
                  style={styles.attachmentImg}
                  resizeMode="cover"
                />
              ))}
            </View>
          )}

          {isUser ? (
            <Text style={[type.body, { color: colors.userBubbleText }]}>
              {message.content}
            </Text>
          ) : (
            <View>
              {message.content ? (
                <MarkdownContent>{message.content}</MarkdownContent>
              ) : isStreaming ? (
                <Text style={[type.secondary, { color: colors.textMuted }]}>
                  Generating…
                </Text>
              ) : null}
              {isStreaming && <BlinkingCursor color={colors.accent} />}
            </View>
          )}

          {!!message.error && (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: colors.dangerMuted, borderColor: colors.danger },
              ]}
            >
              <Text style={[type.caption, { color: colors.danger }]}>
                {message.error}
              </Text>
            </View>
          )}

          {!isUser && !isStreaming && !!message.content && (
            <View style={[styles.footer, { borderTopColor: colors.border }]}>
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {message.tokensPerSecond ? `${message.tokensPerSecond} tok/s` : 'On-device'}
              </Text>
              <TouchableOpacity
                onPress={handleCopyAnswer}
                hitSlop={8}
                style={styles.copyWholeBtn}
                accessibilityRole="button"
                accessibilityLabel="Copy whole answer"
              >
                <KeylineIcon
                  name={copiedAll ? 'check' : 'copy'}
                  size={13}
                  color={copiedAll ? colors.success : colors.textSecondary}
                />
                <Text
                  style={[
                    type.caption,
                    { color: copiedAll ? colors.success : colors.textSecondary },
                  ]}
                >
                  {copiedAll ? 'Copied' : 'Copy answer'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  row: {
    marginVertical: 5,
    paddingHorizontal: 16,
    flexDirection: 'row',
  },
  rowUser: {
    justifyContent: 'flex-end',
  },
  rowAssistant: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: ASTRYX_RADIUS.card,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    borderWidth: 1,
    borderBottomLeftRadius: 4,
    minWidth: '64%',
  },
  attachmentsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  attachmentImg: {
    width: 140,
    height: 140,
    borderRadius: 10,
  },
  cursor: {
    width: 8,
    height: 15,
    borderRadius: 2,
    marginTop: 4,
  },
  errorBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 12,
  },
  copyWholeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
