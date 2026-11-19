import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient } from '@tanstack/react-query';

import { invalidateContentCaches } from '@/lib/admin-cache';
import type { Backend } from '@/services/backend';

const STORAGE_KEY = 'codebro.content.version';

/** The last content counter this device has seen, or null before first check. */
export async function readStoredContentVersion(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/**
 * Compares the server's content counter with the last value seen on this
 * device. A change drops the offline content cache and invalidates the
 * student query keys. A first successful check also clears any cache left by
 * an older app version that had no counter, then records the baseline.
 *
 * Returns true when the content caches were invalidated.
 */
export async function checkContentVersion(
  client: QueryClient,
  backend: Backend,
): Promise<boolean> {
  const version = await backend.content.getVersion();
  const stored = await readStoredContentVersion();

  if (stored === version) return false;

  await invalidateContentCaches(client);
  await AsyncStorage.setItem(STORAGE_KEY, String(version));
  return true;
}
