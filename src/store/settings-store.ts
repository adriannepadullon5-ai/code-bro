import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware';

type PersistedSettings = {
  notificationsEnabled: boolean;
  hapticsEnabled: boolean;
};

type SettingsState = PersistedSettings & {
  setNotificationsEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
};

const STORAGE_KEY = 'codebro.settings.v1';

/**
 * Older installs persisted a theme preference. Dark-only CodeBro ignores it,
 * strips it on read, and rewrites the stored settings without that key.
 */
const storage: PersistStorage<PersistedSettings> = {
  getItem: async (name) => {
    const raw = await AsyncStorage.getItem(name);
    if (!raw) return null;

    let parsed: StorageValue<PersistedSettings>;
    try {
      parsed = JSON.parse(raw) as StorageValue<PersistedSettings>;
    } catch {
      return null;
    }

    const state = parsed.state as Record<string, unknown> | undefined;
    if (!state || typeof state !== 'object' || !('themePreference' in state)) return parsed;

    const { themePreference: _stale, ...cleanState } = state;
    const clean: StorageValue<PersistedSettings> = {
      ...parsed,
      state: cleanState as PersistedSettings,
    };
    await AsyncStorage.setItem(name, JSON.stringify(clean));
    return clean;
  },
  setItem: (name, value) => AsyncStorage.setItem(name, JSON.stringify(value)),
  removeItem: (name) => AsyncStorage.removeItem(name),
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      notificationsEnabled: true,
      hapticsEnabled: true,
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
    }),
    {
      name: STORAGE_KEY,
      storage,
      partialize: ({ notificationsEnabled, hapticsEnabled }) => ({
        notificationsEnabled,
        hapticsEnabled,
      }),
    },
  ),
);
