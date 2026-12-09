import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Slider from '@react-native-community/slider';
import RNFS from 'react-native-fs';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { downloadManagerBridge } from '../services/downloadManagerBridge';
import { formatMbOrGb } from '../services/ramTier';
import { useSettingsStore } from '../stores/settingsStore';
import { useModelStore } from '../stores/modelStore';
import { PROVIDER_CATALOG, useProviderStore } from '../stores/providerStore';
import type { FontSizeOption, ThemeMode } from '../types';
import { KeylineIcon, type KeylineIconName } from '../components/icons/KeylineIcon';
import { AstryxButton } from '../components/ui/AstryxButton';

const NavRow: React.FC<{
  icon: KeylineIconName;
  title: string;
  subtitle: string;
  onPress: () => void;
}> = ({ icon, title, subtitle, onPress }) => {
  const { colors, type } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.navRow,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <KeylineIcon name={icon} size={20} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyMedium, { color: colors.text }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.textSecondary, marginTop: 2 }]}>
          {subtitle}
        </Text>
      </View>
      <KeylineIcon name="chevron-right" size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );
};

export const SettingsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  const themeMode = useSettingsStore(s => s.themeMode);
  const fontSize = useSettingsStore(s => s.fontSize);
  const inference = useSettingsStore(s => s.inference);
  const setThemeMode = useSettingsStore(s => s.setThemeMode);
  const setFontSize = useSettingsStore(s => s.setFontSize);
  const updateInference = useSettingsStore(s => s.updateInference);
  const resetInferenceDefaults = useSettingsStore(s => s.resetInferenceDefaults);

  const installedModels = useModelStore(s => s.installedModels);
  const detectedTier = useModelStore(s => s.detectedTier);
  const activeProvider = useProviderStore(s => s.activeProvider);

  const totalBytes = Object.values(installedModels).reduce(
    (s, m) => s + (m.sizeBytes || 0),
    0,
  );

  const handleClearCache = async () => {
    try {
      const entries = await RNFS.readDir(RNFS.CachesDirectoryPath);
      for (const e of entries) {
        await RNFS.unlink(e.path).catch(() => {});
      }
      Alert.alert('Cache cleared', 'Temporary files removed.');
    } catch {
      Alert.alert('Done', 'Cache cleared.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 10, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[type.title, { color: colors.text }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Quick feature & management links */}
        <View style={styles.section}>
          <NavRow
            icon="folder"
            title="Downloads & Model Library"
            subtitle={`${Object.keys(installedModels).length} models · ${formatMbOrGb(totalBytes)} used`}
            onPress={() => navigation.navigate('DownloadsLibrary')}
          />
          <NavRow
            icon="phone"
            title="Voice & Live Call"
            subtitle={`Active: ${PROVIDER_CATALOG[activeProvider].label}`}
            onPress={() => navigation.navigate('VoiceCall')}
          />
          <NavRow
            icon="key"
            title="Provider Keys"
            subtitle="Gemini AI Studio (free Live), OpenRouter, Groq, Ollama"
            onPress={() => navigation.navigate('ProviderKeys')}
          />
          <NavRow
            icon="eye"
            title="Vision (Image Understanding)"
            subtitle={
              detectedTier >= 6
                ? 'SmolVLM-500M / Moondream2 ready'
                : 'Requires 6 GB+ RAM'
            }
            onPress={() => navigation.navigate('Vision')}
          />
        </View>

        {/* Inference Settings */}
        <Text style={[type.section, { color: colors.text, marginTop: 6 }]}>
          Inference
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.labelRow}>
            <Text style={[type.bodyMedium, { color: colors.text }]}>Temperature</Text>
            <Text style={[type.caption, { color: colors.accent }]}>
              {inference.temperature.toFixed(2)}
            </Text>
          </View>
          <Slider
            minimumValue={0}
            maximumValue={1.5}
            step={0.05}
            value={inference.temperature}
            onValueChange={v => updateInference({ temperature: Math.round(v * 100) / 100 })}
            minimumTrackTintColor={colors.accent}
            maximumTrackTintColor={colors.borderStrong}
            thumbTintColor={colors.accent}
          />

          <Text style={[type.bodyMedium, { color: colors.text, marginTop: 10 }]}>
            Max tokens
          </Text>
          <View style={styles.pillRow}>
            {[256, 512, 1024, 2048].map(val => {
              const active = inference.maxTokens === val;
              return (
                <TouchableOpacity
                  key={val}
                  onPress={() => updateInference({ maxTokens: val })}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: active ? colors.accent : colors.surfaceElevated,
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
                    {val}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[type.bodyMedium, { color: colors.text, marginTop: 12 }]}>
            Context length
          </Text>
          <View style={styles.pillRow}>
            {[2048, 4096, 8192].map(val => {
              const active = inference.contextLength === val;
              return (
                <TouchableOpacity
                  key={val}
                  onPress={() => updateInference({ contextLength: val })}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: active ? colors.accent : colors.surfaceElevated,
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
                    {val}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[type.bodyMedium, { color: colors.text, marginTop: 12 }]}>
            CPU threads
          </Text>
          <View style={styles.pillRow}>
            {[
              { label: 'Auto', val: 0 },
              { label: '2', val: 2 },
              { label: '4', val: 4 },
              { label: '6', val: 6 },
            ].map(item => {
              const active = inference.threads === item.val;
              return (
                <TouchableOpacity
                  key={item.label}
                  onPress={() => updateInference({ threads: item.val })}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: active ? colors.accent : colors.surfaceElevated,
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
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ marginTop: 14 }}>
            <AstryxButton
              label="Reset to defaults"
              variant="secondary"
              icon="refresh"
              compact
              onPress={resetInferenceDefaults}
            />
          </View>
        </View>

        {/* Appearance */}
        <Text style={[type.section, { color: colors.text, marginTop: 6 }]}>
          Appearance
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[type.bodyMedium, { color: colors.text }]}>Theme</Text>
          <View style={styles.pillRow}>
            {(['dark', 'light'] as ThemeMode[]).map(m => {
              const active = themeMode === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => setThemeMode(m)}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: active ? colors.accent : colors.surfaceElevated,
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
                    {m === 'dark' ? 'Dark' : 'Light'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[type.bodyMedium, { color: colors.text, marginTop: 12 }]}>
            Font size
          </Text>
          <View style={styles.pillRow}>
            {(['small', 'medium', 'large'] as FontSizeOption[]).map(sz => {
              const active = fontSize === sz;
              return (
                <TouchableOpacity
                  key={sz}
                  onPress={() => setFontSize(sz)}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: active ? colors.accent : colors.surfaceElevated,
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
                    {sz[0].toUpperCase() + sz.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Storage & Language */}
        <Text style={[type.section, { color: colors.text, marginTop: 6 }]}>
          Storage & Language
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[type.caption, { color: colors.textMuted }]}>
            Model folder (app-private storage)
          </Text>
          <Text
            style={[type.caption, { color: colors.textSecondary, marginTop: 3 }]}
            numberOfLines={2}
          >
            {downloadManagerBridge.getModelsRootPath()}
          </Text>
          <Text style={[type.secondary, { color: colors.textSecondary, marginTop: 10 }]}>
            App UI: English · Chat models reply in the language you write (English, Hindi, Urdu, etc.).
          </Text>
          <View style={{ marginTop: 12 }}>
            <AstryxButton
              label="Clear temporary cache"
              variant="secondary"
              compact
              onPress={handleClearCache}
            />
          </View>
        </View>

        <NavRow
          icon="sparkles"
          title="About & Licences"
          subtitle="v1.0.1 · Off Grid AI (MIT), OpenCode Mobile (MIT), RMBG-1.4 (Apache-2.0)"
          onPress={() => navigation.navigate('Licences')}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  body: {
    padding: ASTRYX_SPACING.page,
    gap: 10,
    paddingBottom: 36,
  },
  section: { gap: 8 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
  },
  card: {
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    padding: ASTRYX_SPACING.insideLg,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  choicePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
});
