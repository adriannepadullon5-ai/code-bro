import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { readOffline, writeOffline } from '@/lib/offline-cache';
import { setBackendForTesting, type Backend } from '@/services/backend';
import { HYDRATE_TIMEOUT_MS, useAuthStore } from '@/store/auth-store';
import type { AuthSession, Profile } from '@/types';

const profile: Profile = {
  id: 'user-1',
  email: 'learner@example.com',
  displayName: 'Learner',
  initials: 'LE',
  skillLevel: 'beginner',
  interests: ['web'],
  xp: 120,
  level: 2,
  streakCurrent: 3,
  streakLongest: 5,
  lastActiveOn: '2026-11-22',
  themePreference: 'system',
  notificationsEnabled: true,
  isAdmin: false,
  deletionRequestedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function backendWith(partial: Partial<Backend>): Backend {
  return partial as Backend;
}

describe('auth store hydration', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useAuthStore.setState({ status: 'loading', session: null, error: null });
  });

  afterEach(() => {
    setBackendForTesting(null);
    jest.useRealTimers();
  });

  it('authenticates and caches the profile when the session loads', async () => {
    setBackendForTesting(
      backendWith({
        auth: {
          getSession: jest.fn(async () => ({ profile })),
        } as unknown as Backend['auth'],
      }),
    );

    await useAuthStore.getState().hydrate();

    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().session?.profile).toEqual(profile);
    await expect(readOffline<Profile>('profile')).resolves.toEqual(profile);
  });

  it('boots from the cached profile without waiting for a hanging session lookup', async () => {
    jest.useFakeTimers();
    await writeOffline('profile', profile);
    const getSession = jest.fn(() => new Promise<AuthSession | null>(() => {}));
    setBackendForTesting(
      backendWith({
        auth: { getSession } as unknown as Backend['auth'],
      }),
    );

    await useAuthStore.getState().hydrate();

    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().session?.profile).toEqual(profile);
    expect(getSession).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(HYDRATE_TIMEOUT_MS);
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().session?.profile).toEqual(profile);
  });

  it('signs out when the background session lookup confirms there is no session', async () => {
    await writeOffline('profile', profile);
    setBackendForTesting(
      backendWith({
        auth: {
          getSession: jest.fn(async () => null),
        } as unknown as Backend['auth'],
      }),
    );

    await useAuthStore.getState().hydrate();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().session).toBeNull();
  });

  it('stops loading when the lookup hangs and no profile is cached', async () => {
    jest.useFakeTimers();
    setBackendForTesting(
      backendWith({
        auth: {
          getSession: () => new Promise<AuthSession | null>(() => {}),
        } as unknown as Backend['auth'],
      }),
    );

    const hydrating = useAuthStore.getState().hydrate();
    await jest.advanceTimersByTimeAsync(HYDRATE_TIMEOUT_MS);
    await hydrating;

    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().session).toBeNull();
  });

  it('clears the cached profile on sign out', async () => {
    await writeOffline('profile', profile);
    setBackendForTesting(
      backendWith({
        auth: {
          signOut: jest.fn(async () => {}),
        } as unknown as Backend['auth'],
      }),
    );

    await useAuthStore.getState().signOut();

    await expect(readOffline<Profile>('profile')).resolves.toBeNull();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
});
