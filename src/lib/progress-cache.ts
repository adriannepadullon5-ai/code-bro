import type { QueryClient } from '@tanstack/react-query';

import { removeOffline, removeOfflinePrefix } from '@/lib/offline-cache';
import {
  challengeKeys,
  gamificationKeys,
  learningKeys,
  progressKeys,
} from '@/lib/query-keys';

/**
 * Every progress-bearing offline entry. Progress flags are embedded in content
 * records (module/lesson/challenge/quiz), so those keys must be dropped too —
 * not only the progress snapshot — after any XP-changing write.
 */
export async function clearProgressOfflineCaches(): Promise<void> {
  await Promise.all([
    removeOffline('progress'),
    removeOffline('overview'),
    removeOffline('challenges'),
    removeOfflinePrefix('challenge:'),
    removeOfflinePrefix('module:'),
    removeOfflinePrefix('lesson:'),
    removeOfflinePrefix('quiz:'),
  ]);
}

/** Invalidates every TanStack family that can display progress numbers. */
export function invalidateProgressQueries(client: QueryClient): void {
  client.invalidateQueries({ queryKey: progressKeys.all });
  client.invalidateQueries({ queryKey: learningKeys.all });
  client.invalidateQueries({ queryKey: challengeKeys.all });
  client.invalidateQueries({ queryKey: gamificationKeys.all });
}
