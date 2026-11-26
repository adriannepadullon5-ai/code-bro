import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSettingsStore } from '@/store/settings-store';

const STORAGE_KEY = 'codebro.settings.v1';

async function settle() {
  for (let index = 0; index < 10; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

async function storedState(): Promise<Record<string, unknown> | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw).state as Record<string, unknown>) : null;
}

describe('dark-only settings persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useSettingsStore.setState({ notificationsEnabled: true, hapticsEnabled: true });
    await settle();
  });

  it.each(['light', 'system'])(
    'ignores and removes a legacy %s theme preference on rehydrate',
    async (legacyPreference) => {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          state: {
            themePreference: legacyPreference,
            notificationsEnabled: false,
            hapticsEnabled: true,
          },
          version: 0,
        }),
      );

      await useSettingsStore.persist.rehydrate();
      await settle();

      expect(useSettingsStore.getState()).not.toHaveProperty('themePreference');
      expect(useSettingsStore.getState().notificationsEnabled).toBe(false);
      expect(useSettingsStore.getState().hapticsEnabled).toBe(true);
      expect(await storedState()).not.toHaveProperty('themePreference');
    },
  );

  it('still persists notification and haptics choices', async () => {
    useSettingsStore.getState().setNotificationsEnabled(false);
    useSettingsStore.getState().setHapticsEnabled(false);
    await settle();

    expect(await storedState()).toEqual({ notificationsEnabled: false, hapticsEnabled: false });
  });
});
