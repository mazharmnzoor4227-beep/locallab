import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../../theme';
import { KeylineIcon } from '../icons/KeylineIcon';
import { AstryxButton } from './AstryxButton';

interface Props {
  message: string;
  variant?: 'error' | 'warning' | 'info';
  onRetry?: () => void;
  retryLabel?: string;
}

export const StatusBanner: React.FC<Props> = ({
  message,
  variant = 'error',
  onRetry,
  retryLabel = 'Retry',
}) => {
  const { colors, type } = useTheme();
  const bg =
    variant === 'error'
      ? colors.dangerMuted
      : variant === 'warning'
      ? colors.warningMuted
      : colors.accentMuted;
  const fg =
    variant === 'error'
      ? colors.danger
      : variant === 'warning'
      ? colors.warning
      : colors.accent;

  return (
    <View style={[styles.box, { backgroundColor: bg, borderColor: fg }]}>
      <KeylineIcon name="warning" size={18} color={fg} />
      <Text style={[type.secondary, styles.msg, { color: colors.text }]}>
        {message}
      </Text>
      {onRetry && (
        <AstryxButton label={retryLabel} onPress={onRetry} variant="secondary" compact />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: ASTRYX_SPACING.insideLg,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
  },
  msg: {
    flex: 1,
  },
});
