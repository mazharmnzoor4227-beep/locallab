import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  ASTRYX_DARK,
  ASTRYX_LIGHT,
  createTypography,
  getFontScale,
  type AstryxColors,
} from './astryx';
import { useSettingsStore } from '../stores/settingsStore';

interface ThemeContextValue {
  colors: AstryxColors;
  type: ReturnType<typeof createTypography>;
  isDark: boolean;
  reduceMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: ASTRYX_DARK,
  type: createTypography(1),
  isDark: true,
  reduceMotion: false,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const themeMode = useSettingsStore(s => s.themeMode);
  const fontSize = useSettingsStore(s => s.fontSize);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = themeMode === 'dark';
    const colors = isDark ? ASTRYX_DARK : ASTRYX_LIGHT;
    const type = createTypography(getFontScale(fontSize));
    return { colors, type, isDark, reduceMotion };
  }, [themeMode, fontSize, reduceMotion]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
