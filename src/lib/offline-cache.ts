import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'codebro.offline.';

export type OfflineEntry<T> = {
  data: T;
  /** Epoch ms of the last successful backend fetch, used to age cached reads. */
  updatedAt: number;
};

/**
 * Offline read cache. Content reads (paths, modules, lessons, quizzes,
 * challenges, progress) go through `useOfflineQuery`, which stores successful
 * fetches here and serves them back while the device is offline. Keys are
 * namespaced by the caller (e.g. "progress", "overview", "module:<id>").
 */
export async function readOfflineEntry<T>(key: string): Promise<OfflineEntry<T> | null> {
  const raw = await AsyncStorage.getItem(`${PREFIX}${key}`);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'data' in parsed &&
      'updatedAt' in parsed &&
      typeof (parsed as { updatedAt: unknown }).updatedAt === 'number'
    ) {
      return parsed as OfflineEntry<T>;
    }
    // Entries written before the stale-while-revalidate change held bare data.
    return { data: parsed as T, updatedAt: 0 };
  } catch {
    return null;
  }
}

export async function readOffline<T>(key: string): Promise<T | null> {
  const entry = await readOfflineEntry<T>(key);
  return entry?.data ?? null;
}

/** Writes a value with a fresh timestamp so `useOfflineQuery` can age it. */
export async function writeOffline<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(`${PREFIX}${key}`, JSON.stringify({ data: value, updatedAt: Date.now() }));
}

export async function removeOffline(key: string): Promise<void> {
  await AsyncStorage.removeItem(`${PREFIX}${key}`);
}

/**
 * Removes every cached entry whose key starts with `keyPrefix`, e.g.
 * `module:` clears all module details after an admin edits content.
 */
export async function removeOfflinePrefix(keyPrefix: string): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const matches = keys.filter((key) => key.startsWith(`${PREFIX}${keyPrefix}`));
  if (matches.length > 0) {
    await AsyncStorage.multiRemove(matches);
  }
}
