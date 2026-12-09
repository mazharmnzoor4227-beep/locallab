import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../../theme';
import type {
  CatalogModel,
  InstalledModelRecord,
  ModelDownloadState,
  RamTier,
} from '../../types';
import { CATEGORY_LABELS, modelFitsTier } from '../../services/catalogService';
import { KeylineIcon } from '../icons/KeylineIcon';
import { AstryxButton } from '../ui/AstryxButton';
import { StatusBanner } from '../ui/StatusBanner';

interface Props {
  model: CatalogModel | null;
  tier: RamTier;
  installed?: InstalledModelRecord;
  download?: ModelDownloadState;
  onClose: () => void;
  onDownload: (model: CatalogModel) => void;
  onDelete: (model: CatalogModel) => void;
}

export const ModelDetailSheet: React.FC<Props> = ({
  model,
  tier,
  installed,
  download,
  onClose,
  onDownload,
  onDelete,
}) => {
  const { colors, type } = useTheme();
  if (!model) return null;

  const fits = modelFitsTier(model, tier);
  const sizeText =
    model.sizeMb >= 1024
      ? `${(model.sizeMb / 1024).toFixed(1)} GB (${model.sizeMb} MB)`
      : `${model.sizeMb} MB`;
  const isBusy =
    download &&
    (download.phase === 'downloading' ||
      download.phase === 'queued' ||
      download.phase === 'verifying' ||
      download.phase === 'extracting');

  return (
    <Modal visible={!!model} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        activeOpacity={1}
        onPress={onClose}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onStartShouldSetResponder={() => true}
        >
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[type.title, { color: colors.text }]}>{model.name}</Text>
              <Text style={[type.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                {CATEGORY_LABELS[model.category]} · {model.quantization || 'Standard'} · {model.licence}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <KeylineIcon name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.statsRow}>
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <Text style={[type.caption, { color: colors.textMuted }]}>Download size</Text>
                <Text style={[type.bodyMedium, { color: colors.text, marginTop: 2 }]}>
                  {sizeText}
                </Text>
              </View>
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <Text style={[type.caption, { color: colors.textMuted }]}>RAM required</Text>
                <Text style={[type.bodyMedium, { color: colors.text, marginTop: 2 }]}>
                  ~{model.ramGbNeeded} GB ({model.minTier} GB+ phone)
                </Text>
              </View>
            </View>

            <Text style={[type.body, { color: colors.text, marginTop: 12 }]}>
              {model.description}
            </Text>

            <View
              style={[
                styles.whyBox,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <Text style={[type.caption, { color: colors.accent }]}>WHY THIS MODEL</Text>
              <Text style={[type.secondary, { color: colors.text, marginTop: 4 }]}>
                {model.whyThisModel}
              </Text>
            </View>

            {!fits && (
              <View style={{ marginTop: 12 }}>
                <StatusBanner
                  variant="warning"
                  message={`This model targets ${model.minTier} GB+ RAM phones. On your ${tier} GB phone it may run slowly or be closed by Android if memory fills up.`}
                />
              </View>
            )}

            {!!model.warningNote && (
              <View style={{ marginTop: 12 }}>
                <StatusBanner variant="warning" message={model.warningNote} />
              </View>
            )}

            <View style={styles.filesWrap}>
              <Text style={[type.caption, { color: colors.textMuted, marginBottom: 4 }]}>
                Source files (Hugging Face)
              </Text>
              {model.files.map(f => (
                <Text
                  key={f.name}
                  style={[type.caption, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  • {f.name}
                </Text>
              ))}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            {installed ? (
              <AstryxButton
                label="Delete model"
                variant="danger"
                icon="trash"
                onPress={() => {
                  onDelete(model);
                  onClose();
                }}
              />
            ) : (
              <AstryxButton
                label={isBusy ? 'Downloading…' : 'Download from Hugging Face'}
                icon="download"
                loading={!!isBusy}
                onPress={() => {
                  onDownload(model);
                  onClose();
                }}
              />
            )}
          </View>
        </View>
      </TouchableOpacity>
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
    maxHeight: '84%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  scroll: {
    maxHeight: 420,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    padding: 10,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
  },
  whyBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
  },
  filesWrap: {
    marginTop: 14,
    marginBottom: 8,
  },
  footer: {
    marginTop: 14,
  },
});
