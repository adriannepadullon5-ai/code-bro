import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

export type AmbientMotion = {
  /** Animation may play: app foregrounded and reduce motion off. */
  active: boolean;
  /** The OS "reduce motion" setting. */
  reduceMotion: boolean;
  /** Render a static, zero-cost presentation instead of an animated one. */
  staticFallback: boolean;
};

function toAppStateStatus(value: string | null | undefined): AppStateStatus {
  return value === 'background' ||
    value === 'inactive' ||
    value === 'extension' ||
    value === 'unknown'
    ? value
    : 'active';
}

/**
 * App-level gate for decorative animation. This deliberately does not import
 * expo-router so shared UI components remain usable outside a route tree;
 * screen-level focus is added by `useScreenAmbientMotion`.
 */
export function useAmbientMotion(): AmbientMotion {
  const reduceMotion = useReducedMotion();
  const [appState, setAppState] = useState<AppStateStatus>(
    toAppStateStatus(AppState.currentState),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => subscription.remove();
  }, []);

  const active = appState === 'active' && !reduceMotion;

  return { active, reduceMotion, staticFallback: reduceMotion };
}
