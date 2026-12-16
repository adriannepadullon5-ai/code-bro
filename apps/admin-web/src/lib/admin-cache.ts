import type { QueryClient } from '@tanstack/react-query';

import { removeOfflinePrefix } from '@/lib/offline-cache';

/**
 * Offline cache keys that can go stale after an admin edit. They mirror the
 * `cacheKey` values passed to `useOfflineQuery` in the student hooks.
 */
const CONTENT_CACHE_PREFIXES = [
  'overview',
  'challenges',
  'module:',
  'lesson:',
  'quiz:',
  'challenge:',
] as const;

/**
 * Drops both layers of cached student content after an admin write: the
 * AsyncStorage offline cache (so an offline device cannot serve a stale
 * draft/published state) and the TanStack Query caches (so mounted screens
 * refetch immediately). Admin queries are refreshed too.
 */
export async function invalidateContentCaches(client: QueryClient): Promise<void> {
  await Promise.all(CONTENT_CACHE_PREFIXES.map((prefix) => removeOfflinePrefix(prefix)));

  await Promise.all([
    client.invalidateQueries({ queryKey: ['learning'] }),
    client.invalidateQueries({ queryKey: ['challenges'] }),
    client.invalidateQueries({ queryKey: ['quiz'] }),
    client.invalidateQueries({ queryKey: ['gamification'] }),
    client.invalidateQueries({ queryKey: ['admin'] }),
  ]);
}
