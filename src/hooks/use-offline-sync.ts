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
    void flushOfflineQueue(getBackend());
  }, []);
}
