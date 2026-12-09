import React, { useMemo } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { CATEGORY_LABELS, getCatalogModelById } from '../services/catalogService';
import { downloadManagerBridge } from '../services/downloadManagerBridge';
import { formatMbOrGb } from '../services/ramTier';
import { useModelStore } from '../stores/modelStore';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { AstryxButton } from '../components/ui/AstryxButton';
import { EmptyState } from '../components/ui/EmptyState';
import { KeylineIcon } from '../components/icons/KeylineIcon';

export const DownloadsLibraryScreen: React.FC = () => {
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  const installed = useModelStore(s => s.installedModels);
  const downloads = useModelStore(s => s.downloads);

  const installedList = useMemo(() => Object.values(installed), [installed]);
  const activeDownloads = useMemo(() => Object.values(downloads), [downloads]);

  const totalBytes = useMemo(
    () => installedList.reduce((sum, r) => sum + (r.sizeBytes || 0), 0),
    [installedList],
  );
  // Visual reference scale: 16 GB bar
  const barPct = Math.min(100, Math.round((totalBytes / (16 * 1024 ** 3)) * 100));

  const confirmDeleteOne = (modelId: string, name: string, bytes: number) => {
    Alert.alert(
      `Delete ${name}?`,
      `Frees ${formatMbOrGb(bytes)} from your phone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => downloadManagerBridge.deleteModel(modelId),
        },
      ],
    );
  };

  const confirmDeleteAll = () => {
    Alert.alert(
      'Delete all downloaded models?',
      `This will permanently delete all ${installedList.length} models and free ${formatMbOrGb(totalBytes)}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete all',
          style: 'destructive',
          onPress: () => downloadManagerBridge.deleteAllModels(),
        },
      ],
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader
        title="Downloads & Library"
        subtitle={`${installedList.length} installed · ${formatMbOrGb(totalBytes)}`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.body}>
        {/* Storage Bar */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.storageTop}>
            <Text style={[type.bodyMedium, { color: colors.text }]}>
              Model storage used
            </Text>
            <Text style={[type.bodyMedium, { color: colors.accent }]}>
              {formatMbOrGb(totalBytes)}
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.surfaceElevated }]}>
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: colors.accent,
                  width: `${totalBytes > 0 ? Math.max(3, barPct) : 0}%`,
                },
              ]}
            />
          </View>
          {installedList.length > 0 && (
            <View style={{ marginTop: 12 }}>
              <AstryxButton
                label="Delete all models"
                icon="trash"
                variant="danger"
                compact
                onPress={confirmDeleteAll}
              />
            </View>
          )}
        </View>

        {/* Active Download Queue */}
        {activeDownloads.length > 0 && (
          <View style={styles.section}>
            <Text style={[type.section, { color: colors.text, marginBottom: 8 }]}>
              Download queue
            </Text>
            {activeDownloads.map(dl => {
              const cat = getCatalogModelById(dl.modelId);
              const pct = Math.round(dl.progress * 100);
              return (
                <View
                  key={dl.modelId}
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[type.bodyMedium, { color: colors.text }]}>
                    {cat?.name || dl.modelId}
                  </Text>
                  <Text style={[type.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                    {dl.phase} · {pct}% ({formatMbOrGb(dl.bytesDownloaded)} /{' '}
                    {formatMbOrGb(dl.totalBytes)})
                  </Text>
                  <View style={styles.queueActions}>
                    {dl.phase === 'paused' ? (
                      <AstryxButton
                        label="Resume"
                        icon="play"
                        compact
                        onPress={() => downloadManagerBridge.resumeDownload(dl.modelId)}
                        style={{ flex: 1 }}
                      />
                    ) : (
                      <AstryxButton
                        label="Pause"
                        icon="pause"
                        variant="secondary"
                        compact
                        onPress={() => downloadManagerBridge.pauseDownload(dl.modelId)}
                        style={{ flex: 1 }}
                      />
                    )}
                    <AstryxButton
                      label="Cancel"
                      variant="ghost"
                      compact
                      onPress={() => downloadManagerBridge.cancelDownload(dl.modelId)}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Installed Models List */}
        <View style={styles.section}>
          <Text style={[type.section, { color: colors.text, marginBottom: 8 }]}>
            Downloaded models
          </Text>
          {installedList.length === 0 ? (
            <EmptyState
              icon="folder"
              title="No models downloaded"
              description="Visit the Store tab to download local Chat, Coding, Image, Vision, or Voice models."
            />
          ) : (
            installedList.map(rec => {
              const cat = getCatalogModelById(rec.modelId);
              const name = cat?.name || rec.modelId;
              const task = cat ? CATEGORY_LABELS[cat.category] : 'Model';
              const ram = cat ? `${cat.ramGbNeeded} GB RAM` : '';
              return (
                <View
                  key={rec.modelId}
                  style={[
                    styles.rowCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[type.bodyMedium, { color: colors.text }]}>
                      {name}
                    </Text>
                    <Text
                      style={[type.caption, { color: colors.textSecondary, marginTop: 3 }]}
                    >
                      {task} · {formatMbOrGb(rec.sizeBytes)}
                      {ram ? ` · ${ram}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => confirmDeleteOne(rec.modelId, name, rec.sizeBytes)}
                    hitSlop={8}
                    style={[
                      styles.delBtn,
                      { backgroundColor: colors.dangerMuted, borderColor: colors.border },
                    ]}
                    accessibilityLabel={`Delete ${name}`}
                  >
                    <KeylineIcon name="trash" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: {
    padding: ASTRYX_SPACING.page,
    gap: 14,
    paddingBottom: 36,
  },
  section: { gap: 8 },
  card: {
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    padding: ASTRYX_SPACING.insideLg,
  },
  storageTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  queueActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    padding: ASTRYX_SPACING.insideLg,
  },
  delBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
