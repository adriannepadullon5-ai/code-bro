import { useEffect } from 'react';

import { flushOfflineQueue } from '@/lib/offline-queue';
import { refreshProgressAfterMutation } from '@/hooks/use-progress';
import { getBackend } from '@/services/backend';
import { queryClient } from '@/services/query-client';

/**
 * Replays progress writes that were queued while offline. Runs once on mount;
 * TanStack Query mutations that fail while offline enqueue writes, and writes
 * that succeed dismiss their queue entry. A replay changes server progress, so
 * the stored snapshot and every affected query are refreshed afterwards.
 */
export function useOfflineSync() {
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (cancelled) return;
      try {
        const backend = getBackend();
        const replayed = await flushOfflineQueue(backend);
        if (replayed > 0) await refreshProgressAfterMutation(queryClient);
      } catch {
        // Backend is not configured (error mode) or unreachable; nothing to sync.
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, []);
}
