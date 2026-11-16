import { useSyncExternalStore } from 'react';

import { useSettingsStore } from '@/store/settings-store';

/**
 * AsyncStorage rehydration is asynchronous. Waiting for it avoids a flash of
 * the wrong theme on cold start. `useSyncExternalStore` subscribes to Zustand's
 * hydration event without triggering a cascading render from an effect.
 */
export function useSettingsHydrated(): boolean {
  return useSyncExternalStore(
    (onStoreChange) => useSettingsStore.persist.onFinishHydration(onStoreChange),
    () => useSettingsStore.persist.hasHydrated(),
    () => false,
  );
}
