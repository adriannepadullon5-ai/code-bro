import type { ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import * as Network from 'expo-network';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { useContentVersionCheck } from '../use-content-version';
import { readOffline, writeOffline } from '@/lib/offline-cache';
import type { Backend } from '@/services/backend';

const mockGetBackend = jest.fn();

jest.mock('@/services/backend', () => ({
  getBackend: () => mockGetBackend(),
}));

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => {} }),
}));

describe('useContentVersionCheck', () => {
  let client: QueryClient;
  let version: number;
  let getVersion: jest.Mock<() => Promise<number>>;
  let appStateListener: ((state: AppStateStatus) => void) | undefined;
  let networkListener:
    | ((state: { isConnected?: boolean; isInternetReachable?: boolean }) => void)
    | undefined;
  const appStateRemove = jest.fn();
  const networkRemove = jest.fn();

  beforeEach(async () => {
    await AsyncStorage.clear();
    client = new QueryClient();
    version = 1;
    getVersion = jest.fn(async () => version);
    mockGetBackend.mockReturnValue({ content: { getVersion } } as unknown as Backend);
    appStateListener = undefined;
    networkListener = undefined;
    appStateRemove.mockClear();
    networkRemove.mockClear();

    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _type: string,
      listener: (state: AppStateStatus) => void,
    ) => {
      appStateListener = listener;
      return { remove: appStateRemove };
    }) as typeof AppState.addEventListener);

    jest.spyOn(Network, 'addNetworkStateListener').mockImplementation(((
      listener: (state: { isConnected?: boolean; isInternetReachable?: boolean }) => void,
    ) => {
      networkListener = listener;
      return { remove: networkRemove };
    }) as typeof Network.addNetworkStateListener);
  });

  afterEach(() => {
    client.clear();
    jest.restoreAllMocks();
  });

  function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }

  async function mount() {
    const view = renderHook(() => useContentVersionCheck(), { wrapper });
    await waitFor(() => expect(getVersion).toHaveBeenCalledTimes(1));
    return view;
  }

  async function seedCachesAfterBaseline() {
    await writeOffline('overview', { paths: [] });
    await client.prefetchQuery({
      queryKey: ['learning', 'overview'],
      queryFn: () => Promise.resolve('data'),
    });
  }

  it('clears legacy caches on mount and records the baseline', async () => {
    await writeOffline('overview', { paths: [] });
    await client.prefetchQuery({
      queryKey: ['learning', 'overview'],
      queryFn: () => Promise.resolve('data'),
    });

    const { unmount } = await mount();

    await expect(readOffline('overview')).resolves.toBeNull();
    expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(true);

    unmount();
    await waitFor(() => expect(appStateRemove).toHaveBeenCalled());
    expect(networkRemove).toHaveBeenCalled();
  });

  it('rechecks and invalidates caches when the app returns to the foreground', async () => {
    const { unmount } = await mount();
    await seedCachesAfterBaseline();
    version = 2;

    appStateListener?.('active');

    await waitFor(() => expect(getVersion).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(true),
    );
    await expect(readOffline('overview')).resolves.toBeNull();
    unmount();
  });

  it('rechecks and invalidates caches when the device reconnects', async () => {
    const { unmount } = await mount();
    await seedCachesAfterBaseline();
    version = 3;

    networkListener?.({ isConnected: true, isInternetReachable: true });

    await waitFor(() => expect(getVersion).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(true),
    );
    await expect(readOffline('overview')).resolves.toBeNull();
    unmount();
  });

  it('ignores network changes that are not a connection', async () => {
    const { unmount } = await mount();

    networkListener?.({ isConnected: false, isInternetReachable: false });

    await Promise.resolve();
    expect(getVersion).toHaveBeenCalledTimes(1);
    unmount();
  });
});
