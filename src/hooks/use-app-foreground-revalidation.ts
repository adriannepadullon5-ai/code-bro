import { useEffect } from 'react';
import { AppState } from 'react-native';

import { invalidateProgressQueries } from '@/lib/progress-cache';
import { queryClient } from '@/services/query-client';

/** Revalidates the shared progress query when the app returns to the foreground. */
export function useAppForegroundRevalidation() {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') invalidateProgressQueries(queryClient);
    });
    return () => subscription.remove();
  }, []);
}
