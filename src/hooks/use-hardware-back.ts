import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Intercept the Android hardware back button. Return true to consume the
 * event. On iOS this hook is a no-op.
 */
export function useHardwareBack(handler: () => boolean, enabled = true): void {
  useEffect(() => {
    if (Platform.OS !== 'android' || !enabled) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', handler);
    return () => subscription.remove();
  }, [handler, enabled]);
}
