import { useQuery, type QueryKey } from '@tanstack/react-query';

import { readOffline, writeOffline } from '@/lib/offline-cache';

type UseOfflineQueryOptions<TData> = {
  /** Offline cache key (e.g. "module:mod-phishing"). */
  cacheKey: string;
  /** TanStack Query key. */
  queryKey: QueryKey;
  queryFn: () => Promise<TData>;
  /** How long a cached entry is considered fresh. Defaults to 5 minutes. */
  staleTimeMs?: number;
  /** Forwarded to TanStack Query, e.g. for not-yet-resolved ids. */
  enabled?: boolean;
};

/**
 * Offline read cache: serve the last successful fetch from AsyncStorage before
 * hitting the backend, and write successful fetches back. Entries older than
 * `staleTimeMs` are refetched by TanStack Query on the next mount, so cached
 * reads keep working offline and do not go stale while the app is in use.
 */
export function useOfflineQuery<TData>({
  cacheKey,
  queryKey,
  queryFn,
  staleTimeMs = 5 * 60 * 1000,
  enabled,
}: UseOfflineQueryOptions<TData>) {
  return useQuery<TData>({
    queryKey,
    queryFn: async (): Promise<TData> => {
      const cached = await readOffline<TData>(cacheKey);
      if (cached !== null) return cached;
      const data = await queryFn();
      await writeOffline(cacheKey, data);
      return data;
    },
    staleTime: staleTimeMs,
    enabled,
  });
}
