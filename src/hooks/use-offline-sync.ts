import { useEffect } from 'react';

import { flushOfflineQueue } from '@/lib/offline-queue';
import { getBackend } from '@/services/backend';

/**
 * Replays progress writes that were queued while offline. Runs once on mount;
 * TanStack Query mutations that fail while offline enqueue writes, and writes
 * that succeed dismiss their queue entry.
 */
export function useOfflineSync() {
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (cancelled) return;
      try {
        const backend = getBackend();
        await flushOfflineQueue(backend);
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
