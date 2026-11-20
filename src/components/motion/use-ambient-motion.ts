import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

export type AmbientMotion = {
  /** Motion may play: screen focused, app foregrounded, reduce motion off. */
  active: boolean;
  /** The OS "reduce motion" setting. */
  reduceMotion: boolean;
  /** Render a static, zero-cost presentation instead of an animated one. */
  staticFallback: boolean;
};

/**
 * Shared gate for decorative/ambient animation. Pausing when the screen is
 * unfocused or the app is backgrounded keeps low-end Android devices cool, and
 * reduce motion switches callers to a cheap static fallback.
 */
function toAppStateStatus(value: string | null | undefined): AppStateStatus {
  return value === 'background' ||
    value === 'inactive' ||
    value === 'extension' ||
    value === 'unknown'
    ? value
    : 'active';
}

export function useAmbientMotion(): AmbientMotion {
  const isFocused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const [appState, setAppState] = useState<AppStateStatus>(
    toAppStateStatus(AppState.currentState),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => subscription.remove();
  }, []);

  const active = isFocused && appState === 'active' && !reduceMotion;

  return { active, reduceMotion, staticFallback: reduceMotion };
}
