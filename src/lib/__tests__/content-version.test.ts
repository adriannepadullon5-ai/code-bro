import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { checkContentVersion, readStoredContentVersion } from '../content-version';
import { readOffline, writeOffline } from '../offline-cache';
import type { Backend } from '@/services/backend';

function backendWithVersion(getVersion: () => Promise<number>): Backend {
  return { content: { getVersion } } as unknown as Backend;
}

async function seedCaches(client: QueryClient) {
  await writeOffline('overview', { paths: [] });
  await writeOffline('module:mod-a', { id: 'mod-a' });
  await client.prefetchQuery({
    queryKey: ['learning', 'overview'],
    queryFn: () => Promise.resolve('data'),
  });
}

describe('checkContentVersion', () => {
  let client: QueryClient;

  beforeEach(async () => {
    await AsyncStorage.clear();
    client = new QueryClient();
  });

  afterEach(() => {
    client.clear();
  });

  it('clears legacy caches and records the first version', async () => {
    await seedCaches(client);
    const backend = backendWithVersion(async () => 7);

    await expect(checkContentVersion(client, backend)).resolves.toBe(true);

    await expect(readStoredContentVersion()).resolves.toBe(7);
    await expect(readOffline('overview')).resolves.toBeNull();
    expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(true);
  });

  it('does nothing when the version is unchanged', async () => {
    const backend = backendWithVersion(async () => 7);
    await checkContentVersion(client, backend);
    await seedCaches(client);

    await expect(checkContentVersion(client, backend)).resolves.toBe(false);

    await expect(readOffline('module:mod-a')).resolves.toEqual({ id: 'mod-a' });
    expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(false);
  });

  it('clears offline content and student queries when the version changes', async () => {
    let version = 7;
    const backend = backendWithVersion(async () => version);
    await checkContentVersion(client, backend);
    await seedCaches(client);

    version = 8;
    await expect(checkContentVersion(client, backend)).resolves.toBe(true);

    await expect(readStoredContentVersion()).resolves.toBe(8);
    await expect(readOffline('overview')).resolves.toBeNull();
    await expect(readOffline('module:mod-a')).resolves.toBeNull();
    expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(true);
  });

  it('leaves caches alone when the version check fails', async () => {
    await seedCaches(client);
    const backend = backendWithVersion(async () => {
      throw new Error('offline');
    });

    await expect(checkContentVersion(client, backend)).rejects.toThrow('offline');

    await expect(readOffline('overview')).resolves.toEqual({ paths: [] });
    expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(false);
  });
});
