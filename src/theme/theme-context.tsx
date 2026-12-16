import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';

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

/** CodeBro is dark-only; no stored or system preference can change it. */
const theme: AppTheme = {
  scheme: 'dark',
  colors: palettes.dark,
  spacing,
  radii,
  sizes,
  typography,
  fonts,
};

const ThemeContext = createContext<AppTheme>(theme);

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (Platform.OS === 'android' || Platform.OS === 'web') {
      SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => {
        // Not fatal: the app still renders with the dark in-app background.
      });
    }
  }, []);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  const theme = useContext(ThemeContext);
  // Return default dark theme if context not yet available (e.g. during initial hydration)
  if (!theme) {
    return {
      scheme: 'dark',
      colors: palettes.dark,
      spacing,
      radii,
      sizes,
      typography,
      fonts,
    };
  }
  return theme;
}

export function useThemeColors(): Palette {
  return useTheme().colors;
}
