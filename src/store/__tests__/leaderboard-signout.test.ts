import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  readLastSeenRank,
  writeLastSeenRank,
} from '@/lib/leaderboard-last-seen';
import { setBackendForTesting, type Backend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import type { AuthSession, Profile } from '@/types';

const USER_ID = '33333333-3333-4333-8333-333333333333';
const profile: Profile = {
  id: USER_ID,
  email: 'learner@example.com',
  displayName: 'Learner',
  initials: 'LE',
  skillLevel: 'beginner',
  interests: [],
  xp: 320,
  level: 1,
  streakCurrent: 0,
  streakLongest: 0,
  lastActiveOn: null,
  themePreference: 'system',
  notificationsEnabled: true,
  isAdmin: false,
  deletionRequestedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('leaderboard last-seen rank on sign-out', () => {
  beforeEach(async () => {
    await writeLastSeenRank(USER_ID, 2);
  });

  afterEach(() => {
    setBackendForTesting(null);
  });

  it('clears the signed-in user\'s last-seen rank', async () => {
    setBackendForTesting({
      auth: { signOut: jest.fn(async () => {}) },
    } as unknown as Backend);

    useAuthStore.setState({
      status: 'authenticated',
      session: { profile } as AuthSession,
      error: null,
    });
    await useAuthStore.getState().signOut();

    await expect(readLastSeenRank(USER_ID)).resolves.toBeNull();
  });
});
