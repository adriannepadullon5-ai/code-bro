import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'codebro.offline.';

/**
 * Offline read cache. Content reads (paths, modules, lessons, quizzes,
 * challenges) go through `useOfflineQuery`, which stores successful fetches
 * here and serves them back while the device is offline. Keys are namespaced by
 * the caller (e.g. "overview", "module:<id>", "lesson:<id>", "quiz:<id>",
 * "challenges", "challenge:<id>").
 */
export async function readOffline<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(`${PREFIX}${key}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeOffline<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(`${PREFIX}${key}`, JSON.stringify(value));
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
