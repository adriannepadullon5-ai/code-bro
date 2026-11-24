import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Last-seen rank is a celebration aid, not progress data. It is namespaced by
 * user id so signing out (or switching accounts) never celebrates a rank that
 * belonged to somebody else.
 */
const KEY_PREFIX = 'codebro.leaderboard.lastSeenRank.';

export function lastSeenRankKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export async function readLastSeenRank(userId: string): Promise<number | null> {
  const raw = await AsyncStorage.getItem(lastSeenRankKey(userId));
  if (raw === null) return null;
  const rank = Number(raw);
  return Number.isFinite(rank) ? rank : null;
}

export async function writeLastSeenRank(userId: string, rank: number): Promise<void> {
  await AsyncStorage.setItem(lastSeenRankKey(userId), String(rank));
}

export async function clearLastSeenRank(userId: string): Promise<void> {
  await AsyncStorage.removeItem(lastSeenRankKey(userId));
}

export async function clearAllLastSeenRanks(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const stale = keys.filter((key) => key.startsWith(KEY_PREFIX));
  if (stale.length > 0) await AsyncStorage.multiRemove(stale);
}
