import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { setBackendForTesting, type Backend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import type { AuthSession } from '@/types';

function backendWith(partial: Partial<Backend>): Backend {
  return partial as Backend;
}

describe('auth startup hardening', () => {
  let getItemSpy: { mockRestore: () => void } | undefined;

  beforeEach(() => {
    jest.useFakeTimers();
    useAuthStore.setState({ status: 'loading', session: null, error: null });
  });

  afterEach(() => {
    getItemSpy?.mockRestore();
    getItemSpy = undefined;
    jest.restoreAllMocks();
    setBackendForTesting(null);
    jest.useRealTimers();
  });

  it('falls through to signed-out when the cached-profile read never settles', async () => {
    getItemSpy = jest
      .spyOn(AsyncStorage, 'getItem')
      .mockImplementation(() => new Promise<string | null>(() => {}));

    void useAuthStore.getState().hydrate();
    await jest.advanceTimersByTimeAsync(8000);

    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('falls through to signed-out when getSession rejects', async () => {
    setBackendForTesting(
      backendWith({
        auth: {
          getSession: jest.fn(async () => {
            throw new Error('network unavailable');
          }),
        } as unknown as Backend['auth'],
      }),
    );

    await expect(useAuthStore.getState().hydrate()).resolves.toBeUndefined();

    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('falls through to signed-out when getSession never settles', async () => {
    setBackendForTesting(
      backendWith({
        auth: {
          getSession: () => new Promise<AuthSession | null>(() => {}),
        } as unknown as Backend['auth'],
      }),
    );

    void useAuthStore.getState().hydrate();
    await jest.advanceTimersByTimeAsync(8000);

    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
});
