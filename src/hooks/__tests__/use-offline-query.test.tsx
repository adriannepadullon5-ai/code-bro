import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactNode } from 'react';

import { useOfflineQuery } from '@/hooks/use-offline-query';
import { writeOffline } from '@/lib/offline-cache';

function wrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

describe('useOfflineQuery — stale-while-revalidate', () => {
  let client: QueryClient;

  beforeEach(async () => {
    await AsyncStorage.clear();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
  });

  afterEach(() => {
    client.clear();
  });

  it('shows cached data instantly, then replaces it with fresh backend data', async () => {
    await writeOffline('progress', 'stale');
    let resolveBackend: (value: string) => void = () => {};
    const backend = jest.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveBackend = resolve;
        }),
    );

    const { result } = await renderHook(
      () =>
        useOfflineQuery<string>({
          cacheKey: 'progress',
          queryKey: ['progress', 'snapshot'],
          queryFn: backend,
          staleTimeMs: 0,
        }),
      { wrapper: wrapper(client) },
    );

    await waitFor(() => expect(result.current.data).toBe('stale'));
    // The cached value must never be the end of the story: the backend is
    // queried in the background even though a cache entry exists.
    await waitFor(() => expect(backend).toHaveBeenCalledTimes(1));

    await act(async () => {
      resolveBackend('fresh');
    });

    await waitFor(() => expect(result.current.data).toBe('fresh'));
  });

  it('writes fresh backend data back to the offline cache', async () => {
    const backend = jest.fn(async () => 'fresh');
    const { result } = await renderHook(
      () =>
        useOfflineQuery<string>({
          cacheKey: 'progress',
          queryKey: ['progress', 'snapshot'],
          queryFn: backend,
          staleTimeMs: 0,
        }),
      { wrapper: wrapper(client) },
    );

    await waitFor(() => expect(result.current.data).toBe('fresh'));
    await waitFor(async () => expect(await AsyncStorage.getItem('codebro.offline.progress')).not.toBeNull());
  });

  it('revalidates again when the query is refetched on screen focus', async () => {
    let calls = 0;
    const backend = jest.fn(async () => `fresh-${++calls}`);
    const { result } = await renderHook(
      () =>
        useOfflineQuery<string>({
          cacheKey: 'progress',
          queryKey: ['progress', 'snapshot'],
          queryFn: backend,
          staleTimeMs: 0,
        }),
      { wrapper: wrapper(client) },
    );

    await waitFor(() => expect(result.current.data).toBe('fresh-1'));
    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() => expect(result.current.data).toBe('fresh-2'));
    expect(backend).toHaveBeenCalledTimes(2);
  });
});
