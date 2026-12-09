import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import type { CatalogModel, ModelCategory } from '../types';
import {
  CATEGORY_LABELS,
  filterCatalogModels,
} from '../services/catalogService';
import { detectDeviceRam, formatMbOrGb } from '../services/ramTier';
import { downloadManagerBridge } from '../services/downloadManagerBridge';
import { useModelStore } from '../stores/modelStore';
import { KeylineIcon } from '../components/icons/KeylineIcon';
import { ModelCard } from '../components/store/ModelCard';
import { ModelDetailSheet } from '../components/store/ModelDetailSheet';
import { EmptyState } from '../components/ui/EmptyState';

type CategoryFilter = ModelCategory | 'all';

const CATEGORIES: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'chat', label: 'Chat' },
  { id: 'coding', label: 'Coding' },
  { id: 'image', label: 'Image' },
  { id: 'vision', label: 'Vision' },
  { id: 'voice', label: 'Voice' },
];

const CATEGORY_ORDER: ModelCategory[] = ['chat', 'coding', 'image', 'vision', 'voice'];

export const HomeStoreScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  const installedModels = useModelStore(s => s.installedModels);
  const downloads = useModelStore(s => s.downloads);
  const loadedModelId = useModelStore(s => s.loadedModelId);
  const loadingModelId = useModelStore(s => s.loadingModelId);
  const detectedTier = useModelStore(s => s.detectedTier);
  const showAllTiers = useModelStore(s => s.showAllTiers);
  const setDetectedRam = useModelStore(s => s.setDetectedRam);
  const setShowAllTiers = useModelStore(s => s.setShowAllTiers);
  const setActiveChatModelId = useModelStore(s => s.setActiveChatModelId);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [detailModel, setDetailModel] = useState<CatalogModel | null>(null);

  useEffect(() => {
    detectDeviceRam().then(({ rawGb, tier }) => {
      setDetectedRam(rawGb, tier);
    });
  }, [setDetectedRam]);

  const totalUsedBytes = useMemo(
    () =>
      Object.values(installedModels).reduce(
        (sum, r) => sum + (r.sizeBytes || 0),
        0,
      ),
    [installedModels],
  );

  const sections = useMemo(() => {
    const models = filterCatalogModels({
      tier: detectedTier,
      showAllTiers,
      category,
      query,
    });
    const grouped: Array<{ title: string; category: ModelCategory; data: CatalogModel[] }> = [];
    for (const cat of CATEGORY_ORDER) {
      const items = models.filter(m => m.category === cat);
      if (items.length > 0) {
        grouped.push({
          title: CATEGORY_LABELS[cat],
          category: cat,
          data: items,
        });
      }
    }
    return grouped;
  }, [detectedTier, showAllTiers, category, query]);

  const handleOpenModel = (model: CatalogModel) => {
    if (model.category === 'chat' || model.category === 'coding') {
      setActiveChatModelId(model.id);
      navigation.navigate('Chat', { modelId: model.id });
    } else if (model.category === 'image') {
      navigation.navigate('ImageStudioTab');
    } else if (model.category === 'vision') {
      navigation.navigate('Vision');
    } else if (model.category === 'voice') {
      navigation.navigate('VoiceCall');
    }
  };

  const handleDownload = (model: CatalogModel) => {
    const start = () => {
      downloadManagerBridge.startModelDownload(model);
    };
    if (model.minTier > detectedTier) {
      Alert.alert(
        'Above phone RAM tier',
        `${model.name} recommends ${model.minTier} GB+ RAM, while your phone was detected in the ${detectedTier} GB tier. It may run slowly or close under memory pressure. Download anyway?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Download', onPress: start },
        ],
      );
      return;
    }
    if (model.warningNote) {
      Alert.alert(model.name, model.warningNote, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Download', onPress: start },
      ]);
      return;
    }
    start();
  };

  const handleDelete = (model: CatalogModel) => {
    Alert.alert(
      `Delete ${model.name}?`,
      `Frees ${formatMbOrGb(installedModels[model.id]?.sizeBytes ?? model.sizeMb * 1024 * 1024)} of storage.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            downloadManagerBridge.deleteModel(model.id);
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.topArea,
          {
            paddingTop: insets.top + 10,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.brandRow}>
          <Text style={[type.title, { color: colors.text }]}>LocalLab</Text>
          <View
            style={[
              styles.storagePill,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <KeylineIcon name="folder" size={14} color={colors.textSecondary} />
            <Text style={[type.caption, { color: colors.textSecondary }]}>
              {formatMbOrGb(totalUsedBytes)} of models
            </Text>
          </View>
        </View>

        <View style={styles.tierRow}>
          <View style={styles.tierTextWrap}>
            <KeylineIcon name="cpu" size={14} color={colors.accent} />
            <Text
              style={[type.caption, { color: colors.textSecondary, flexShrink: 1 }]}
              numberOfLines={1}
            >
              {showAllTiers
                ? `Your phone: ${detectedTier} GB — showing all models`
                : `Your phone: ${detectedTier} GB — showing models for ${detectedTier} GB`}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowAllTiers(!showAllTiers)}
            style={[
              styles.allToggle,
              {
                backgroundColor: showAllTiers ? colors.accentMuted : colors.surface,
                borderColor: showAllTiers ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={[
                type.caption,
                { color: showAllTiers ? colors.accent : colors.textSecondary },
              ]}
            >
              {showAllTiers ? 'All models' : 'Filter: Fits phone'}
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <KeylineIcon name="search" size={17} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search models by name or task…"
            placeholderTextColor={colors.textMuted}
            style={[type.body, styles.searchInput, { color: colors.text }]}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
              <KeylineIcon name="x" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {CATEGORIES.map(c => {
            const active = category === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => setCategory(c.id)}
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
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={[type.section, { color: colors.text }]}>
              {section.title}
            </Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {section.data.length}
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <ModelCard
            model={item}
            tier={detectedTier}
            installed={installedModels[item.id]}
            download={downloads[item.id]}
            isLoaded={loadedModelId === item.id}
            isLoading={loadingModelId === item.id}
            onPressCard={() => setDetailModel(item)}
            onDownload={() => handleDownload(item)}
            onPause={() => downloadManagerBridge.pauseDownload(item.id)}
            onResume={() => downloadManagerBridge.resumeDownload(item.id)}
            onCancel={() => downloadManagerBridge.cancelDownload(item.id)}
            onOpenOrLoad={() => handleOpenModel(item)}
            onDelete={() => handleDelete(item)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title="No matching models"
            description="Try clearing your search or enabling All models to see models from higher RAM tiers."
          />
        }
      />

      <ModelDetailSheet
        model={detailModel}
        tier={detectedTier}
        installed={detailModel ? installedModels[detailModel.id] : undefined}
        download={detailModel ? downloads[detailModel.id] : undefined}
        onClose={() => setDetailModel(null)}
        onDownload={handleDownload}
        onDelete={handleDelete}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topArea: {
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  storagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
  },
  tierTextWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  allToggle: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 12,
    height: 42,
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
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  listContent: {
    padding: ASTRYX_SPACING.page,
    paddingBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 10,
  },
});
