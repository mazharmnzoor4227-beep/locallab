import React from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../../theme';
import { getCatalogModelById } from '../../services/catalogService';
import { useModelStore } from '../../stores/modelStore';
import { KeylineIcon } from '../icons/KeylineIcon';

interface Props {
  visible: boolean;
  currentModelId: string;
  onSelect: (modelId: string) => void;
  onClose: () => void;
}

export const ModelSwitcherModal: React.FC<Props> = ({
  visible,
  currentModelId,
  onSelect,
  onClose,
}) => {
  const { colors, type } = useTheme();
  const installed = useModelStore(s => s.installedModels);

  const chatModels = Object.keys(installed)
    .map(id => getCatalogModelById(id))
    .filter(
      (m): m is NonNullable<typeof m> =>
        !!m && (m.category === 'chat' || m.category === 'coding' || m.category === 'vision'),
    );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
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
            <Text style={[type.section, { color: colors.text }]}>Switch model</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <KeylineIcon name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={chatModels}
            keyExtractor={item => item.id}
            renderItem={({ item }) => {
              const active = item.id === currentModelId;
              return (
                <TouchableOpacity
                  onPress={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                  style={[
                    styles.row,
                    {
                      backgroundColor: active ? colors.accentMuted : colors.surfaceElevated,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[type.bodyMedium, { color: colors.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[type.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                      {item.category.toUpperCase()} · {item.sizeMb >= 1024 ? `${(item.sizeMb / 1024).toFixed(1)} GB` : `${item.sizeMb} MB`}
                    </Text>
                  </View>
                  {active && <KeylineIcon name="check" size={18} color={colors.accent} />}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <Text style={[type.secondary, { color: colors.textSecondary, paddingVertical: 16 }]}>
                No other downloaded chat models.
              </Text>
            }
          />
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
    maxHeight: '70%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    marginBottom: 8,
    gap: 10,
  },
});
