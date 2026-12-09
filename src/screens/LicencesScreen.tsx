import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { ScreenHeader } from '../components/ui/ScreenHeader';

const CREDITS = [
  {
    name: 'Off Grid AI (OGAM)',
    licence: 'MIT License',
    note: 'Base on-device inference engine, LocalDream SD integration, and resilient download manager.',
  },
  {
    name: 'OpenCode Mobile (dzianisv/opencode-mobile)',
    licence: 'MIT License',
    note: 'Chat UI patterns, code block & markdown rendering architecture adapted to Astryx.',
  },
  {
    name: 'Keyline Icons',
    licence: 'MIT License',
    note: 'Minimal 24x24 geometric line icon design language.',
  },
  {
    name: 'BRIA RMBG-1.4 & U2-Net-P',
    licence: 'Apache-2.0 License',
    note: 'On-device foreground/background segmentation models.',
  },
  {
    name: 'llama.cpp / llama.rn & whisper.cpp / whisper.rn',
    licence: 'MIT License',
    note: 'On-device GGUF LLM, multimodal vision, and Whisper speech recognition.',
  },
  {
    name: 'ONNX Runtime & Piper Voices',
    licence: 'MIT License',
    note: 'On-device ONNX inference for image tools and neural text-to-speech.',
  },
  {
    name: 'Real-ESRGAN x4plus',
    licence: 'BSD-3-Clause License',
    note: 'On-device image super-resolution upscaling.',
  },
  {
    name: 'Liquid Foundation Models (LFM3)',
    licence: 'LFM Open License v1.0',
    note: 'Default recommended mobile language model.',
  },
];

export const LicencesScreen: React.FC = () => {
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader
        title="About & Licences"
        subtitle="LocalLab v1.0.1"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.body}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[type.section, { color: colors.text }]}>LocalLab</Text>
          <Text style={[type.caption, { color: colors.textSecondary, marginTop: 4 }]}>
            Version 1.0.1 (2) · com.mazharansari.locallab
          </Text>
          <Text style={[type.body, { color: colors.text, marginTop: 10 }]}>
            Everything runs on your phone. Nothing leaves your device.
          </Text>
          <Text style={[type.secondary, { color: colors.textSecondary, marginTop: 8 }]}>
            Video generation is planned for a future version, when a phone-sized open video model exists.
          </Text>
        </View>

        <Text style={[type.section, { color: colors.text, marginTop: 6 }]}>
          Open-Source Credits & Licences
        </Text>

        {CREDITS.map(c => (
          <View
            key={c.name}
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.row}>
              <Text style={[type.bodyMedium, { color: colors.text, flex: 1 }]}>
                {c.name}
              </Text>
              <Text style={[type.caption, { color: colors.accent }]}>{c.licence}</Text>
            </View>
            <Text style={[type.secondary, { color: colors.textSecondary, marginTop: 4 }]}>
              {c.note}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: {
    padding: ASTRYX_SPACING.page,
    gap: 10,
    paddingBottom: 36,
  },
  card: {
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    padding: ASTRYX_SPACING.insideLg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
