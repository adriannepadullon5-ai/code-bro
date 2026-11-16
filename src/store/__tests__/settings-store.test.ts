import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSettingsStore } from '@/store/settings-store';

const STORAGE_KEY = 'codebro.settings.v1';

async function settle() {
  for (let index = 0; index < 10; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('theme preference persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useSettingsStore.setState({
      themePreference: 'system',
      notificationsEnabled: true,
      hapticsEnabled: true,
    });
  });

  it('writes the chosen theme to storage', async () => {
    useSettingsStore.getState().setThemePreference('dark');
    await settle();

    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).state.themePreference).toBe('dark');
  });

  it('rehydrates the persisted theme after a restart', async () => {
    useSettingsStore.setState({ themePreference: 'system', notificationsEnabled: true });
    await settle();
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: { themePreference: 'light', notificationsEnabled: false, hapticsEnabled: true },
        version: 0,
      }),
    );
    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState().themePreference).toBe('light');
    expect(useSettingsStore.getState().notificationsEnabled).toBe(false);
  });
});
