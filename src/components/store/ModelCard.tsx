import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../../theme';
import type {
  CatalogModel,
  InstalledModelRecord,
  ModelDownloadState,
  RamTier,
} from '../../types';
import { CATEGORY_LABELS, modelFitsTier } from '../../services/catalogService';
import { formatMbOrGb } from '../../services/ramTier';
import { KeylineIcon } from '../icons/KeylineIcon';
import { AstryxButton } from '../ui/AstryxButton';
import { PressableScale } from '../ui/PressableScale';

interface Props {
  model: CatalogModel;
  tier: RamTier;
  installed?: InstalledModelRecord;
  download?: ModelDownloadState;
  isLoaded?: boolean;
  isLoading?: boolean;
  onPressCard: () => void;
  onDownload: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onOpenOrLoad: () => void;
  onDelete: () => void;
}

export const ModelCard: React.FC<Props> = ({
  model,
  tier,
  installed,
  download,
  isLoaded,
  isLoading,
  onPressCard,
  onDownload,
  onPause,
  onResume,
  onCancel,
  onOpenOrLoad,
  onDelete,
}) => {
  const { colors, type } = useTheme();
  const fits = modelFitsTier(model, tier);
  const isRecommended = model.recommendedForTiers?.includes(tier);
  const sizeText =
    installed && installed.sizeBytes > 0
      ? formatMbOrGb(installed.sizeBytes)
      : model.sizeMb >= 1024
      ? `${(model.sizeMb / 1024).toFixed(1)} GB`
      : `${model.sizeMb} MB`;

  const phase = download?.phase ?? 'idle';
  const isActiveDl =
    phase === 'queued' ||
    phase === 'downloading' ||
    phase === 'verifying' ||
    phase === 'extracting';
  const isPaused = phase === 'paused';
  const isFailed = phase === 'failed';
  const pct = Math.round((download?.progress ?? 0) * 100);

  return (
    <PressableScale
      onPress={installed ? onOpenOrLoad : onPressCard}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: isLoaded ? colors.accent : colors.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <View style={styles.nameRow}>
            <Text
              style={[type.section, { color: colors.text, flexShrink: 1 }]}
              numberOfLines={1}
            >
              {model.name}
            </Text>
            {installed ? (
              <View
                style={[
                  styles.badge,
                  { backgroundColor: colors.successMuted, borderColor: colors.success },
                ]}
              >
                <Text style={[type.caption, { color: colors.success }]}>
                  Downloaded
                </Text>
              </View>
            ) : isRecommended ? (
              <View
                style={[
                  styles.badge,
                  { backgroundColor: colors.accentMuted, borderColor: colors.accent },
                ]}
              >
                <Text style={[type.caption, { color: colors.accent }]}>
                  Recommended
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={[type.caption, { color: colors.textSecondary, marginTop: 3 }]}>
            {CATEGORY_LABELS[model.category]} · {sizeText} · {model.ramGbNeeded} GB RAM
          </Text>
        </View>
      </View>

      <Text
        style={[type.secondary, { color: colors.textSecondary, marginTop: 8 }]}
        numberOfLines={2}
      >
        {model.description}
      </Text>

      <View
        style={[
          styles.whyBox,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ]}
      >
        <Text style={[type.caption, { color: colors.textSecondary }]} numberOfLines={2}>
          Why this model: <Text style={{ color: colors.text }}>{model.whyThisModel}</Text>
        </Text>
      </View>

      {!fits && !installed && (
        <View style={styles.warnRow}>
          <KeylineIcon name="warning" size={14} color={colors.warning} />
          <Text style={[type.caption, { color: colors.warning, flex: 1 }]}>
            Needs {model.minTier} GB+ RAM (your phone is {tier} GB tier)
          </Text>
        </View>
      )}

      {(isActiveDl || isPaused) && download && (
        <View style={styles.progressWrap}>
          <View style={styles.progressHeader}>
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {phase === 'verifying'
                ? 'Verifying checksum…'
                : phase === 'extracting'
                ? 'Extracting model…'
                : phase === 'paused'
                ? `Paused · ${pct}%`
                : `Downloading · ${pct}%`}
            </Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {formatMbOrGb(download.bytesDownloaded)} / {formatMbOrGb(download.totalBytes)}
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.surfaceElevated }]}>
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: isPaused ? colors.warning : colors.accent,
                  width: `${Math.max(2, Math.min(100, pct))}%`,
                },
              ]}
            />
          </View>
        </View>
      )}

      {isFailed && download?.error && (
        <Text style={[type.caption, { color: colors.danger, marginTop: 8 }]}>
          {download.error}
        </Text>
      )}

      <View style={styles.actionsRow}>
        {installed ? (
          <>
            <AstryxButton
              label={
                model.category === 'chat' || model.category === 'coding'
                  ? isLoaded
                    ? 'Open Chat (Loaded)'
                    : 'Open Chat'
                  : model.category === 'vision'
                  ? 'Downloaded · Vision'
                  : 'Downloaded'
              }
              onPress={onOpenOrLoad}
              variant={
                model.category === 'chat' || model.category === 'coding'
                  ? 'primary'
                  : 'success'
              }
              icon={
                model.category === 'chat' || model.category === 'coding'
                  ? 'chat'
                  : 'check'
              }
              loading={isLoading}
              compact
              style={{ flex: 1 }}
            />
            <TouchableOpacity
              onPress={onDelete}
              hitSlop={8}
              style={[
                styles.iconAction,
                { backgroundColor: colors.dangerMuted, borderColor: colors.border },
              ]}
              accessibilityLabel={`Delete ${model.name}`}
            >
              <KeylineIcon name="trash" size={16} color={colors.danger} />
            </TouchableOpacity>
          </>
        ) : isActiveDl ? (
          <>
            <AstryxButton
              label="Pause"
              onPress={onPause}
              variant="secondary"
              icon="pause"
              compact
              style={{ flex: 1 }}
              disabled={phase === 'verifying' || phase === 'extracting'}
            />
            <AstryxButton
              label="Cancel"
              onPress={onCancel}
              variant="ghost"
              compact
            />
          </>
        ) : isPaused ? (
          <>
            <AstryxButton
              label="Resume"
              onPress={onResume}
              variant="primary"
              icon="play"
              compact
              style={{ flex: 1 }}
            />
            <AstryxButton
              label="Cancel"
              onPress={onCancel}
              variant="ghost"
              compact
            />
          </>
        ) : isFailed ? (
          <>
            <AstryxButton
              label="Retry"
              onPress={onDownload}
              variant="primary"
              icon="refresh"
              compact
              style={{ flex: 1 }}
            />
            <AstryxButton
              label="Cancel"
              onPress={onCancel}
              variant="ghost"
              compact
            />
          </>
        ) : (
          <AstryxButton
            label={`Download (${sizeText})`}
            onPress={onDownload}
            variant="primary"
            icon="download"
            compact
            style={{ flex: 1 }}
          />
        )}
      </View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    padding: ASTRYX_SPACING.insideLg,
    marginBottom: ASTRYX_SPACING.cardGap,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  whyBox: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  progressWrap: {
    marginTop: 10,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  iconAction: {
    width: 34,
    height: 34,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
