import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect } from 'react';

import { readOfflineEntry, writeOffline } from '@/lib/offline-cache';

type UseOfflineQueryOptions<TData> = {
  /** Offline cache key (e.g. "progress", "module:mod-phishing"). */
  cacheKey: string;
  /** TanStack Query key. */
  queryKey: QueryKey;
  queryFn: () => Promise<TData>;
  /**
   * How long fetched data is considered fresh. Defaults to 0: cached data is
   * shown instantly from AsyncStorage, while every mount revalidates in the
   * background.
   */
  staleTimeMs?: number;
  /** Forwarded to TanStack Query, e.g. for not-yet-resolved ids. */
  enabled?: boolean;
};

/**
 * Stale-while-revalidate read cache: a stored entry is put into the query cache
 * immediately (with its original timestamp so TanStack knows it is stale), then
 * the backend is always queried to replace it. Focus, reconnect and app
 * foreground revalidation are handled by the query client defaults.
 */
export function useOfflineQuery<TData>({
  cacheKey,
  queryKey,
  queryFn,
  staleTimeMs = 0,
  enabled,
}: UseOfflineQueryOptions<TData>) {
  const queryClient = useQueryClient();
  const serializedKey = JSON.stringify(queryKey);

  useEffect(() => {
    let active = true;
    void readOfflineEntry<TData>(cacheKey).then((entry) => {
      if (!active || !entry || queryClient.getQueryData(queryKey) !== undefined) return;
      queryClient.setQueryData(queryKey, entry.data, { updatedAt: entry.updatedAt });
    });
    return () => {
      active = false;
    };
    // `serializedKey` is the stable form of `queryKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, serializedKey, queryClient]);

  return useQuery<TData>({
    queryKey,
    queryFn: async (): Promise<TData> => {
      const data = await queryFn();
      await writeOffline(cacheKey, data);
      return data;
    },
    staleTime: staleTimeMs,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    enabled,
  });
}
