import { Platform } from 'react-native';
import type { FontSizeOption, ThemeMode } from '../types';

export interface AstryxColors {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  accentMuted: string;
  success: string;
  successMuted: string;
  warning: string;
  warningMuted: string;
  danger: string;
  dangerMuted: string;
  userBubble: string;
  userBubbleText: string;
  assistantBubble: string;
  codeBg: string;
  codeHeaderBg: string;
  overlay: string;
}

export const ASTRYX_DARK: AstryxColors = {
  mode: 'dark',
  bg: '#0B0B0D',
  surface: '#16161A',
  surfaceElevated: '#1E1E24',
  surfacePressed: '#26262E',
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
  text: '#F5F5F7',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  accent: '#2E7CF6',
  accentText: '#FFFFFF',
  accentMuted: 'rgba(46, 124, 246, 0.16)',
  success: '#22C55E',
  successMuted: 'rgba(34, 197, 94, 0.14)',
  warning: '#F59E0B',
  warningMuted: 'rgba(245, 158, 11, 0.14)',
  danger: '#EF4444',
  dangerMuted: 'rgba(239, 68, 68, 0.14)',
  userBubble: '#2E7CF6',
  userBubbleText: '#FFFFFF',
  assistantBubble: '#16161A',
  codeBg: '#101014',
  codeHeaderBg: '#1A1A20',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export const ASTRYX_LIGHT: AstryxColors = {
  mode: 'light',
  bg: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceElevated: '#EDEEF2',
  surfacePressed: '#E2E4EA',
  border: 'rgba(11, 11, 13, 0.08)',
  borderStrong: 'rgba(11, 11, 13, 0.16)',
  text: '#0B0B0D',
  textSecondary: '#52525B',
  textMuted: '#71717A',
  accent: '#2E7CF6',
  accentText: '#FFFFFF',
  accentMuted: 'rgba(46, 124, 246, 0.12)',
  success: '#16A34A',
  successMuted: 'rgba(22, 163, 74, 0.12)',
  warning: '#D97706',
  warningMuted: 'rgba(217, 119, 6, 0.12)',
  danger: '#DC2626',
  dangerMuted: 'rgba(220, 38, 38, 0.12)',
  userBubble: '#2E7CF6',
  userBubbleText: '#FFFFFF',
  assistantBubble: '#FFFFFF',
  codeBg: '#F1F2F6',
  codeHeaderBg: '#E5E7ED',
  overlay: 'rgba(11, 11, 13, 0.45)',
};

export const ASTRYX_SPACING = {
  page: 16,
  cardGap: 12,
  inside: 8,
  insideLg: 12,
} as const;

export const ASTRYX_RADIUS = {
  card: 16,
  button: 12,
  chip: 999,
  code: 10,
} as const;

export const ASTRYX_FONTS = {
  sans: Platform.select({ android: 'sans-serif', ios: 'System', default: 'System' }),
  mono: Platform.select({ android: 'monospace', ios: 'Menlo', default: 'monospace' }),
} as const;

export function getFontScale(option: FontSizeOption): number {
  switch (option) {
    case 'small':
      return 0.9;
    case 'large':
      return 1.14;
    default:
      return 1.0;
  }
}

export function createTypography(scale: number) {
  return {
    title: {
      fontFamily: ASTRYX_FONTS.sans,
      fontSize: Math.round(20 * scale),
      lineHeight: Math.round(26 * scale),
      fontWeight: '600' as const,
      letterSpacing: -0.3,
    },
    section: {
      fontFamily: ASTRYX_FONTS.sans,
      fontSize: Math.round(16 * scale),
      lineHeight: Math.round(22 * scale),
      fontWeight: '600' as const,
      letterSpacing: -0.2,
    },
    body: {
      fontFamily: ASTRYX_FONTS.sans,
      fontSize: Math.round(15 * scale),
      lineHeight: Math.round(22 * scale),
      fontWeight: '400' as const,
    },
    bodyMedium: {
      fontFamily: ASTRYX_FONTS.sans,
      fontSize: Math.round(15 * scale),
      lineHeight: Math.round(22 * scale),
      fontWeight: '500' as const,
    },
    secondary: {
      fontFamily: ASTRYX_FONTS.sans,
      fontSize: Math.round(13 * scale),
      lineHeight: Math.round(18 * scale),
      fontWeight: '400' as const,
    },
    caption: {
      fontFamily: ASTRYX_FONTS.sans,
      fontSize: Math.round(12 * scale),
      lineHeight: Math.round(16 * scale),
      fontWeight: '500' as const,
    },
    mono: {
      fontFamily: ASTRYX_FONTS.mono,
      fontSize: Math.round(13 * scale),
      lineHeight: Math.round(19 * scale),
    },
  };
}

export const ASTRYX_MOTION = {
  fastMs: 150,
  normalMs: 220,
  pressScale: 0.97,
} as const;
