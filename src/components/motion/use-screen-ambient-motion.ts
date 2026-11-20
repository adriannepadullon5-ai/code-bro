import { useIsFocused } from 'expo-router';

import { useAmbientMotion, type AmbientMotion } from './use-ambient-motion';

/** Screen-level gate: app foregrounded, route focused and reduce motion off. */
export function useScreenAmbientMotion(): AmbientMotion {
  const isFocused = useIsFocused();
  const ambient = useAmbientMotion();

  return { ...ambient, active: ambient.active && isFocused };
}
