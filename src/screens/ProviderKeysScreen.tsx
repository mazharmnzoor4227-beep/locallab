import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { PROVIDER_CATALOG, useProviderStore } from '../stores/providerStore';
import type { VoiceProviderId } from '../types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { AstryxButton } from '../components/ui/AstryxButton';
import { StatusBanner } from '../components/ui/StatusBanner';

const PROVIDERS: VoiceProviderId[] = [
  'local',
  'gemini',
  'openrouter',
  'groq',
  'ollama',
  'openai',
  'grok',
];

export const ProviderKeysScreen: React.FC = () => {
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  const activeProvider = useProviderStore(s => s.activeProvider);
  const modelsByProvider = useProviderStore(s => s.modelsByProvider);
  const ollamaBaseUrl = useProviderStore(s => s.ollamaBaseUrl);
  const hasKeyByProvider = useProviderStore(s => s.hasKeyByProvider);
  const setActiveProvider = useProviderStore(s => s.setActiveProvider);
  const setProviderModel = useProviderStore(s => s.setProviderModel);
  const setOllamaBaseUrl = useProviderStore(s => s.setOllamaBaseUrl);
  const saveApiKey = useProviderStore(s => s.saveApiKey);
  const clearApiKey = useProviderStore(s => s.clearApiKey);
  const refreshKeyFlags = useProviderStore(s => s.refreshKeyFlags);

  const [keyDrafts, setKeyDrafts] = useState<Partial<Record<VoiceProviderId, string>>>({});
  const [ollamaDraft, setOllamaDraft] = useState(ollamaBaseUrl);

  useEffect(() => {
    refreshKeyFlags();
  }, [refreshKeyFlags]);

  const handleSaveKey = async (pid: VoiceProviderId) => {
    const val = (keyDrafts[pid] ?? '').trim();
    if (!val) {
      Alert.alert('Empty key', 'Paste your API key before saving.');
      return;
    }
    await saveApiKey(pid, val);
    setKeyDrafts(prev => ({ ...prev, [pid]: '' }));
    Alert.alert('Saved securely', `${PROVIDER_CATALOG[pid].label} key stored in Android Keystore.`);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader
        title="Providers & Keys"
        subtitle="On-device default · Bring your own keys for Voice & Live Call"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <StatusBanner
          variant="info"
          message="Keys are stored only in your device Keystore. On-Device mode makes zero network calls. Gemini AI Studio key is free (no card) for Gemini Live."
        />

        {PROVIDERS.map(pid => {
          const meta = PROVIDER_CATALOG[pid];
          const isActive = activeProvider === pid;
          const hasKey = hasKeyByProvider[pid];

          return (
            <View
              key={pid}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: isActive ? colors.accent : colors.border,
                },
              ]}
            >
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[type.section, { color: colors.text }]}>{meta.label}</Text>
                  <Text style={[type.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                    {meta.supportsRealtimeLiveCall
                      ? 'Live Call (WebSocket) + Voice Mode'
                      : 'Push-to-Talk Voice Mode (no realtime WebSocket)'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setActiveProvider(pid)}
                  style={[
                    styles.selectPill,
                    {
                      backgroundColor: isActive ? colors.accent : colors.surfaceElevated,
                      borderColor: isActive ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      type.caption,
                      { color: isActive ? colors.accentText : colors.textSecondary },
                    ]}
                  >
                    {isActive ? 'Active' : 'Use'}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[type.caption, { color: colors.textSecondary, marginTop: 8 }]}>
                {meta.realtimeEndpointNote}
              </Text>

              {pid !== 'local' && (
                <View style={styles.fieldGroup}>
                  <Text style={[type.caption, { color: colors.textMuted }]}>Model ID</Text>
                  <TextInput
                    value={modelsByProvider[pid]}
                    onChangeText={v => setProviderModel(pid, v)}
                    style={[
                      type.secondary,
                      styles.input,
                      {
                        color: colors.text,
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                </View>
              )}

              {pid === 'ollama' && (
                <View style={styles.fieldGroup}>
                  <Text style={[type.caption, { color: colors.textMuted }]}>
                    Ollama server URL
                  </Text>
                  <View style={styles.keyRow}>
                    <TextInput
                      value={ollamaDraft}
                      onChangeText={setOllamaDraft}
                      placeholder="http://192.168.1.10:11434/v1"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      style={[
                        type.secondary,
                        styles.input,
                        {
                          flex: 1,
                          color: colors.text,
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                    <AstryxButton
                      label="Save"
                      compact
                      onPress={() => {
                        setOllamaBaseUrl(ollamaDraft.trim());
                        Alert.alert('Saved', 'Ollama URL updated.');
                      }}
                    />
                  </View>
                </View>
              )}

              {pid !== 'local' && pid !== 'ollama' && (
                <View style={styles.fieldGroup}>
                  <Text style={[type.caption, { color: colors.textMuted }]}>
                    API Key ({hasKey ? 'Saved' : 'Not set'})
                  </Text>
                  <View style={styles.keyRow}>
                    <TextInput
                      value={keyDrafts[pid] ?? ''}
                      onChangeText={v => setKeyDrafts(p => ({ ...p, [pid]: v }))}
                      placeholder={hasKey ? '••••••••••••••••' : `Paste ${meta.label} key…`}
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry
                      autoCapitalize="none"
                      style={[
                        type.secondary,
                        styles.input,
                        {
                          flex: 1,
                          color: colors.text,
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                    <AstryxButton
                      label="Save"
                      compact
                      onPress={() => handleSaveKey(pid)}
                    />
                    {hasKey && (
                      <AstryxButton
                        label="Clear"
                        variant="ghost"
                        compact
                        onPress={() => clearApiKey(pid)}
                      />
                    )}
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: {
    padding: ASTRYX_SPACING.page,
    gap: 12,
    paddingBottom: 36,
  },
  card: {
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    padding: ASTRYX_SPACING.insideLg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  fieldGroup: {
    marginTop: 10,
    gap: 4,
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
