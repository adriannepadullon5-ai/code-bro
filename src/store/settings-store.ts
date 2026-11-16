import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ThemePreference } from '@/types';

type SettingsState = {
  themePreference: ThemePreference;
  notificationsEnabled: boolean;
  hapticsEnabled: boolean;
  setThemePreference: (preference: ThemePreference) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      themePreference: 'system',
      notificationsEnabled: true,
      hapticsEnabled: true,
      setThemePreference: (themePreference) => set({ themePreference }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
    }),
    {
      name: 'codebro.settings.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ themePreference, notificationsEnabled, hapticsEnabled }) => ({
        themePreference,
        notificationsEnabled,
        hapticsEnabled,
      }),
    },
  ),
);
