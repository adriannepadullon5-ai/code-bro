import * as SystemUI from 'expo-system-ui';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { Platform, useColorScheme } from 'react-native';

import { useSettingsStore } from '@/store/settings-store';
import type { ColorScheme, Palette } from '@/theme/tokens';
import {
  fonts,
  palettes,
  radii,
  sizes,
  spacing,
  typography,
} from '@/theme/tokens';

export type AppTheme = {
  scheme: ColorScheme;
  colors: Palette;
  spacing: typeof spacing;
  radii: typeof radii;
  sizes: typeof sizes;
  typography: typeof typography;
  fonts: typeof fonts;
};

const ThemeContext = createContext<AppTheme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const preference = useSettingsStore((state) => state.themePreference);

  const scheme: ColorScheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const theme = useMemo<AppTheme>(
    () => ({
      scheme,
      colors: palettes[scheme],
      spacing,
      radii,
      sizes,
      typography,
      fonts,
    }),
    [scheme],
  );

  useEffect(() => {
    if (Platform.OS === 'android' || Platform.OS === 'web') {
      SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => {
        // Not fatal: the app still renders with the correct in-app background.
      });
    }
  }, [theme.colors.background]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return theme;
}

export function useThemeColors(): Palette {
  return useTheme().colors;
}
