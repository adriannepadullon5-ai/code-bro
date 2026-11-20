import type { QueryClient } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';

import { useOfflineQuery } from '@/hooks/use-offline-query';
import { clearProgressOfflineCaches, invalidateProgressQueries } from '@/lib/progress-cache';
import { deriveProgress } from '@/lib/progress';
import { progressKeys } from '@/lib/query-keys';
import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import type { ProgressData } from '@/types';

/**
 * The single progress/profile query. Every screen reads its counts, percentages,
 * streak week and continue target from this snapshot.
 */
export function useProgress() {
  const query = useOfflineQuery<ProgressData>({
    cacheKey: 'progress',
    queryKey: progressKeys.snapshot(),
    queryFn: () => getBackend().gamification.getProgress(),
  });
  return { ...query, data: query.data ? deriveProgress(query.data) : undefined };
}

/** Call from every progress mutation so all screens agree without a reload. */
export function useRefreshProgress() {
  const client = useQueryClient();
  return async () => {
    await clearProgressOfflineCaches();
    invalidateProgressQueries(client);
    await useAuthStore.getState().refreshProfile();
  };
}

export async function refreshProgressAfterMutation(client: QueryClient): Promise<void> {
  await clearProgressOfflineCaches();
  invalidateProgressQueries(client);
  await useAuthStore.getState().refreshProfile();
}
