import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { ASTRYX_RADIUS, useTheme } from '../../theme';
import { KeylineIcon, type KeylineIconName } from '../icons/KeylineIcon';
import { PressableScale } from './PressableScale';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: KeylineIconName;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const AstryxButton: React.FC<Props> = ({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  compact = false,
  style,
}) => {
  const { colors, type } = useTheme();

  let bg = colors.accent;
  let fg = colors.accentText;
  let border = 'transparent';

  if (variant === 'secondary') {
    bg = colors.surfaceElevated;
    fg = colors.text;
    border = colors.border;
  } else if (variant === 'ghost') {
    bg = 'transparent';
    fg = colors.textSecondary;
    border = colors.border;
  } else if (variant === 'danger') {
    bg = colors.dangerMuted;
    fg = colors.danger;
    border = colors.danger;
  } else if (variant === 'success') {
    bg = colors.successMuted;
    fg = colors.success;
    border = colors.success;
  }

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.btn,
        compact ? styles.compact : styles.regular,
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: border === 'transparent' ? 0 : 1,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <KeylineIcon name={icon} size={compact ? 16 : 18} color={fg} />
      ) : null}
      <View style={styles.labelWrap}>
        <Text
          style={[
            compact ? type.caption : type.bodyMedium,
            { color: fg, fontWeight: '600' },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ASTRYX_RADIUS.button,
    gap: 6,
  },
  regular: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    minHeight: 44,
  },
  compact: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 34,
  },
  labelWrap: {
    flexShrink: 1,
  },
});
