import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { ASTRYX_RADIUS, useTheme } from '../../theme';
import { KeylineIcon } from '../icons/KeylineIcon';

interface Props {
  code: string;
  language?: string;
}

const MAX_INITIAL_LINES = 100;
const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
  'import', 'export', 'from', 'default', 'async', 'await', 'try', 'catch',
  'class', 'interface', 'type', 'enum', 'def', 'in', 'not', 'and', 'or',
  'true', 'false', 'null', 'undefined', 'None', 'True', 'False', 'SELECT',
  'FROM', 'WHERE', 'INSERT', 'UPDATE', 'DELETE', 'val', 'fun', 'public', 'private',
]);

function highlightLine(
  line: string,
  palette: { text: string; keyword: string; string: string; comment: string; number: string },
): React.ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
    return <Text style={{ color: palette.comment }}>{line}</Text>;
  }
  const tokens = line.split(/(\s+|"[^"]*"|'[^']*'|`[^`]*`|\b\d+(?:\.\d+)?\b|[(){}[\],.;:])/g);
  return tokens.map((tok, i) => {
    if (!tok) return null;
    if (
      (tok.startsWith('"') && tok.endsWith('"')) ||
      (tok.startsWith("'") && tok.endsWith("'")) ||
      (tok.startsWith('`') && tok.endsWith('`'))
    ) {
      return (
        <Text key={i} style={{ color: palette.string }}>
          {tok}
        </Text>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      return (
        <Text key={i} style={{ color: palette.number }}>
          {tok}
        </Text>
      );
    }
    if (KEYWORDS.has(tok)) {
      return (
        <Text key={i} style={{ color: palette.keyword, fontWeight: '600' }}>
          {tok}
        </Text>
      );
    }
    return (
      <Text key={i} style={{ color: palette.text }}>
        {tok}
      </Text>
    );
  });
}

export const CodeBlock: React.FC<Props> = ({ code, language }) => {
  const { colors, type, isDark } = useTheme();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const lines = useMemo(() => code.replace(/\n$/, '').split('\n'), [code]);
  const visibleLines = expanded ? lines : lines.slice(0, MAX_INITIAL_LINES);
  const hasMore = lines.length > MAX_INITIAL_LINES;

  const syntaxPalette = useMemo(
    () =>
      isDark
        ? {
            text: '#E4E4E7',
            keyword: '#60A5FA',
            string: '#34D399',
            comment: '#71717A',
            number: '#FBBF24',
          }
        : {
            text: '#18181B',
            keyword: '#2563EB',
            string: '#059669',
            comment: '#71717A',
            number: '#D97706',
          },
    [isDark],
  );

  const handleCopy = () => {
    Clipboard.setString(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.codeBg, borderColor: colors.border },
      ]}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: colors.codeHeaderBg, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[type.caption, styles.lang, { color: colors.textSecondary }]}>
          {(language || 'code').slice(0, 32)}
        </Text>
        <TouchableOpacity
          onPress={handleCopy}
          hitSlop={8}
          style={styles.copyBtn}
          accessibilityRole="button"
          accessibilityLabel="Copy code"
        >
          <KeylineIcon
            name={copied ? 'check' : 'copy'}
            size={14}
            color={copied ? colors.success : colors.accent}
          />
          <Text
            style={[
              type.caption,
              { color: copied ? colors.success : colors.accent },
            ]}
          >
            {copied ? 'Copied' : 'Copy'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.body}>
        {visibleLines.map((line, idx) => (
          <Text
            key={idx}
            style={[type.mono, styles.codeText]}
            selectable={Platform.OS === 'ios'}
          >
            {line.length > 0 ? highlightLine(line, syntaxPalette) : ' '}
          </Text>
        ))}
      </View>

      {hasMore && !expanded && (
        <TouchableOpacity
          onPress={() => setExpanded(true)}
          style={[styles.expandBtn, { borderTopColor: colors.border }]}
        >
          <Text style={[type.caption, { color: colors.accent }]}>
            Show all {lines.length} lines
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: ASTRYX_RADIUS.code,
    borderWidth: 1,
    marginVertical: 8,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  lang: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  body: {
    padding: 12,
  },
  codeText: {
    flexShrink: 1,
  },
  expandBtn: {
    paddingVertical: 8,
    alignItems: 'center',
    borderTopWidth: 1,
  },
});
