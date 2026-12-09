import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ASTRYX_RADIUS, useTheme } from '../../theme';
import { KeylineIcon } from '../icons/KeylineIcon';

interface Props {
  text: string;
  streaming?: boolean;
}

export const ReasoningBlock: React.FC<Props> = ({ text, streaming }) => {
  const { colors, type } = useTheme();
  const [expanded, setExpanded] = useState(false);

  return (
    <TouchableOpacity
      onPress={() => setExpanded(prev => !prev)}
      activeOpacity={0.8}
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <KeylineIcon name="sparkles" size={14} color={colors.accent} />
        <Text style={[type.caption, styles.label, { color: colors.textSecondary }]}>
          {streaming ? 'Thinking…' : 'Thought process'}
        </Text>
        <KeylineIcon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={14}
          color={colors.textMuted}
        />
      </View>
      {expanded && (
        <Text style={[type.secondary, styles.body, { color: colors.textSecondary }]}>
          {text}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: ASTRYX_RADIUS.code,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    flex: 1,
  },
  body: {
    marginTop: 8,
    lineHeight: 19,
  },
});
