import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../../theme';
import { KeylineIcon, type KeylineIconName } from '../icons/KeylineIcon';

interface Props {
  icon: KeylineIconName;
  title: string;
  description: string;
  children?: React.ReactNode;
}

export const EmptyState: React.FC<Props> = ({ icon, title, description, children }) => {
  const { colors, type } = useTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View
        style={[
          styles.iconRing,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ]}
      >
        <KeylineIcon name={icon} size={24} color={colors.textSecondary} />
      </View>
      <Text style={[type.section, styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[type.secondary, styles.desc, { color: colors.textSecondary }]}>
        {description}
      </Text>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: ASTRYX_SPACING.page * 1.25,
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    alignItems: 'center',
  },
  iconRing: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    textAlign: 'center',
    marginBottom: 6,
  },
  desc: {
    textAlign: 'center',
    lineHeight: 20,
  },
  actions: {
    marginTop: 16,
    width: '100%',
    gap: 8,
  },
});
