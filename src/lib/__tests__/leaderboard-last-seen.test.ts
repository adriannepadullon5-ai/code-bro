import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it } from '@jest/globals';

import {
  clearAllLastSeenRanks,
  clearLastSeenRank,
  readLastSeenRank,
  writeLastSeenRank,
  lastSeenRankKey,
} from '@/lib/leaderboard-last-seen';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('leaderboard last-seen rank', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('namespaces the stored rank by user id', async () => {
    await writeLastSeenRank(USER_A, 4);
    await writeLastSeenRank(USER_B, 9);

    expect(await readLastSeenRank(USER_A)).toBe(4);
    expect(await readLastSeenRank(USER_B)).toBe(9);
    expect(lastSeenRankKey(USER_A)).not.toBe(lastSeenRankKey(USER_B));
  });

  it('clears only the requested user on sign-out', async () => {
    await writeLastSeenRank(USER_A, 4);
    await writeLastSeenRank(USER_B, 9);
    await clearLastSeenRank(USER_A);

    expect(await readLastSeenRank(USER_A)).toBeNull();
    expect(await readLastSeenRank(USER_B)).toBe(9);
  });

  it('clears every namespaced key when asked', async () => {
    await writeLastSeenRank(USER_A, 4);
    await writeLastSeenRank(USER_B, 9);
    await clearAllLastSeenRanks();

    expect(await readLastSeenRank(USER_A)).toBeNull();
    expect(await readLastSeenRank(USER_B)).toBeNull();
  });
});
