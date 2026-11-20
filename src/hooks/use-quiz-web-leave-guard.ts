import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Native quiz back handling lives in the quiz screen itself. This adds the
 * matching browser guard so leaving a timed quiz via web back/forward or a tab
 * close still asks for confirmation.
 */
export function useQuizWebLeaveGuard(): void {
  const pathname = usePathname();
  const isActive = /^\/quiz\/[^/]+$/.test(pathname);

  useEffect(() => {
    if (!isActive || Platform.OS !== 'web' || typeof window === 'undefined') return;

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isActive]);
}
