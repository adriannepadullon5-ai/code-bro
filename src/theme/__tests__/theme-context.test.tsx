import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { useEffect } from 'react';
import { act, create } from 'react-test-renderer';
import * as ReactNative from 'react-native';

import { useSettingsStore } from '@/store/settings-store';
import { ThemeProvider, useTheme, type AppTheme } from '@/theme';
import { palettes } from '@/theme/tokens';

const STORAGE_KEY = 'codebro.settings.v1';

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(async () => undefined),
}));

const useColorScheme = jest.spyOn(ReactNative, 'useColorScheme');

function ThemeProbe({ onTheme }: { onTheme: (theme: AppTheme) => void }) {
  const theme = useTheme();
  useEffect(() => {
    onTheme(theme);
  }, [onTheme, theme]);
  return null;
}

function renderTheme(): AppTheme {
  let captured: AppTheme | null = null;
  act(() => {
    create(
      <ThemeProvider>
        <ThemeProbe onTheme={(theme) => { captured = theme; }} />
      </ThemeProvider>,
    );
  });
  if (!captured) throw new Error('ThemeProvider did not provide a theme');
  return captured;
}

async function settle() {
  for (let index = 0; index < 10; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('dark-only theme resolution', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useSettingsStore.setState({ notificationsEnabled: true, hapticsEnabled: true });
    await settle();
  });

  afterEach(() => {
    useColorScheme.mockClear();
  });

  afterAll(() => {
    useColorScheme.mockRestore();
  });

  it.each(['light', 'dark'] as const)('resolves dark when the system is %s', (systemScheme) => {
    useColorScheme.mockReturnValue(systemScheme);

    const theme = renderTheme();

    expect(theme.scheme).toBe('dark');
    expect(theme.colors).toBe(palettes.dark);
    expect(theme.colors.background).toBe('#0A0F1C');
  });

  it('ignores and clears a stored light preference even when the system is light', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: { themePreference: 'light', notificationsEnabled: false, hapticsEnabled: true },
        version: 0,
      }),
    );
    await act(async () => {
      await useSettingsStore.persist.rehydrate();
    });
    useColorScheme.mockReturnValue('light');

    const theme = renderTheme();
    const raw = await AsyncStorage.getItem(STORAGE_KEY);

    expect(theme.scheme).toBe('dark');
    expect(raw ? (JSON.parse(raw).state as Record<string, unknown>) : {}).not.toHaveProperty(
      'themePreference',
    );
  });

  it('ignores a stored system preference', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: { themePreference: 'system', notificationsEnabled: true, hapticsEnabled: true },
        version: 0,
      }),
    );
    await act(async () => {
      await useSettingsStore.persist.rehydrate();
    });
    useColorScheme.mockReturnValue('light');

    expect(renderTheme().scheme).toBe('dark');
  });
});
