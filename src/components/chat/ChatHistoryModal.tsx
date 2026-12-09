import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../../theme';
import { useChatStore } from '../../stores/chatStore';
import { KeylineIcon } from '../icons/KeylineIcon';

interface Props {
  visible: boolean;
  modelId: string;
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onClose: () => void;
}

export const ChatHistoryModal: React.FC<Props> = ({
  visible,
  modelId,
  activeSessionId,
  onSelectSession,
  onClose,
}) => {
  const { colors, type } = useTheme();
  const sessions = useChatStore(s => s.sessions);
  const deleteSession = useChatStore(s => s.deleteSession);
  const exportSessionTxt = useChatStore(s => s.exportSessionTxt);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions
      .filter(s => s.modelId === modelId)
      .filter(
        s =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.messages.some(m => m.content.toLowerCase().includes(q)),
      );
  }, [sessions, modelId, query]);

  const handleExport = async (sessionId: string) => {
    try {
      const path = await exportSessionTxt(sessionId);
      Alert.alert('Exported', `Saved chat transcript:\n${path.split('/').pop()}`);
    } catch (err: any) {
      Alert.alert('Export failed', err?.message || 'Could not export chat.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[type.section, { color: colors.text }]}>Chat history</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <KeylineIcon name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.searchWrap,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <KeylineIcon name="search" size={16} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search chats…"
              placeholderTextColor={colors.textMuted}
              style={[type.secondary, styles.searchInput, { color: colors.text }]}
            />
          </View>

          <FlatList
            data={filtered}
            keyExtractor={item => item.id}
            renderItem={({ item }) => {
              const active = item.id === activeSessionId;
              return (
                <View
                  style={[
                    styles.row,
                    {
                      backgroundColor: active ? colors.accentMuted : colors.surfaceElevated,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={() => {
                      onSelectSession(item.id);
                      onClose();
                    }}
                  >
                    <Text
                      style={[type.bodyMedium, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[type.caption, { color: colors.textSecondary, marginTop: 2 }]}
                    >
                      {item.messages.length} messages ·{' '}
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleExport(item.id)}
                    hitSlop={8}
                    style={styles.iconBtn}
                    accessibilityLabel="Export as .txt"
                  >
                    <KeylineIcon name="share" size={17} color={colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => deleteSession(item.id)}
                    hitSlop={8}
                    style={styles.iconBtn}
                    accessibilityLabel="Delete chat"
                  >
                    <KeylineIcon name="trash" size={17} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              );
            }}
            ListEmptyComponent={
              <Text
                style={[
                  type.secondary,
                  { color: colors.textSecondary, textAlign: 'center', paddingVertical: 24 },
                ]}
              >
                No saved chats for this model yet.
              </Text>
            }
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: ASTRYX_RADIUS.card,
    borderTopRightRadius: ASTRYX_RADIUS.card,
    borderTopWidth: 1,
    padding: ASTRYX_SPACING.page,
    maxHeight: '78%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    marginBottom: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    marginBottom: 8,
    gap: 8,
  },
  iconBtn: {
    padding: 6,
  },
});
