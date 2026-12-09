import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { getCatalogModelById } from '../services/catalogService';
import { useChatStore } from '../stores/chatStore';
import { useModelStore } from '../stores/modelStore';
import { KeylineIcon } from '../components/icons/KeylineIcon';
import { EmptyState } from '../components/ui/EmptyState';
import { AstryxButton } from '../components/ui/AstryxButton';

export const ChatsListScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  const sessions = useChatStore(s => s.sessions);
  const deleteSession = useChatStore(s => s.deleteSession);
  const exportSessionTxt = useChatStore(s => s.exportSessionTxt);
  const installed = useModelStore(s => s.installedModels);

  const [query, setQuery] = useState('');
  const [filterModelId, setFilterModelId] = useState<string | null>(null);

  const downloadedChatModels = useMemo(
    () =>
      Object.keys(installed)
        .map(id => getCatalogModelById(id))
        .filter(
          (m): m is NonNullable<typeof m> =>
            !!m &&
            (m.category === 'chat' ||
              m.category === 'coding' ||
              m.category === 'vision'),
        ),
    [installed],
  );

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions
      .filter(s => !filterModelId || s.modelId === filterModelId)
      .filter(
        s =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.messages.some(m => m.content.toLowerCase().includes(q)),
      );
  }, [sessions, filterModelId, query]);

  const handleExport = async (sessionId: string) => {
    try {
      const path = await exportSessionTxt(sessionId);
      Alert.alert('Exported', `Saved ${path.split('/').pop()}`);
    } catch (err: any) {
      Alert.alert('Export failed', err?.message || 'Could not export chat.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 10,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text style={[type.title, { color: colors.text }]}>Chats</Text>

        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <KeylineIcon name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search saved chats…"
            placeholderTextColor={colors.textMuted}
            style={[type.body, styles.searchInput, { color: colors.text }]}
          />
        </View>

        {downloadedChatModels.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            <TouchableOpacity
              onPress={() => setFilterModelId(null)}
              style={[
                styles.chip,
                {
                  backgroundColor: !filterModelId ? colors.accent : colors.surface,
                  borderColor: !filterModelId ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  type.caption,
                  { color: !filterModelId ? colors.accentText : colors.textSecondary },
                ]}
              >
                All models
              </Text>
            </TouchableOpacity>
            {downloadedChatModels.map(m => {
              const active = filterModelId === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => setFilterModelId(active ? null : m.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      type.caption,
                      { color: active ? colors.accentText : colors.textSecondary },
                    ]}
                  >
                    {m.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      <FlatList
        data={filteredSessions}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const modelName = getCatalogModelById(item.modelId)?.name ?? item.modelId;
          const isInstalled = !!installed[item.modelId];
          return (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => {
                  if (!isInstalled) {
                    Alert.alert(
                      'Model not downloaded',
                      `Download ${modelName} from the Store to continue this chat.`,
                    );
                    return;
                  }
                  navigation.navigate('Chat', {
                    modelId: item.modelId,
                    sessionId: item.id,
                  });
                }}
              >
                <Text
                  style={[type.bodyMedium, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <Text
                  style={[type.caption, { color: colors.textSecondary, marginTop: 3 }]}
                >
                  {modelName} · {item.messages.length} msgs ·{' '}
                  {new Date(item.updatedAt).toLocaleDateString()}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleExport(item.id)}
                hitSlop={8}
                style={styles.iconBtn}
                accessibilityLabel="Export chat as .txt"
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
          downloadedChatModels.length > 0 ? (
            <EmptyState
              icon="chat"
              title="No chats yet"
              description="Start an offline conversation with one of your downloaded models."
            >
              {downloadedChatModels.slice(0, 2).map(m => (
                <AstryxButton
                  key={m.id}
                  label={`Chat with ${m.name}`}
                  icon="chat"
                  onPress={() => navigation.navigate('Chat', { modelId: m.id })}
                />
              ))}
            </EmptyState>
          ) : (
            <EmptyState
              icon="store"
              title="Download a model first"
              description="Visit the Store tab to download a Chat or Coding model such as LFM3 1.7B."
            >
              <AstryxButton
                label="Browse Model Store"
                icon="store"
                onPress={() => navigation.navigate('StoreTab')}
              />
            </EmptyState>
          )
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
  },
  chipsRow: {
    gap: 8,
    paddingTop: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  list: {
    padding: ASTRYX_SPACING.page,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    gap: 8,
  },
  iconBtn: {
    padding: 6,
  },
});
