import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import { invalidateContentCaches } from '../admin-cache';
import { readOffline, removeOfflinePrefix, writeOffline } from '../offline-cache';

describe('removeOfflinePrefix', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('removes every entry with the prefix and keeps the rest', async () => {
    await writeOffline('module:mod-a', { id: 'mod-a' });
    await writeOffline('module:mod-b', { id: 'mod-b' });
    await writeOffline('lesson:les-a', { id: 'les-a' });
    await writeOffline('overview', { paths: [] });

    await removeOfflinePrefix('module:');

    await expect(readOffline('module:mod-a')).resolves.toBeNull();
    await expect(readOffline('module:mod-b')).resolves.toBeNull();
    await expect(readOffline('lesson:les-a')).resolves.toEqual({ id: 'les-a' });
    await expect(readOffline('overview')).resolves.toEqual({ paths: [] });
  });

  it('is a no-op when nothing matches', async () => {
    await writeOffline('overview', { paths: [] });
    await expect(removeOfflinePrefix('quiz:')).resolves.toBeUndefined();
    await expect(readOffline('overview')).resolves.toEqual({ paths: [] });
  });
});

describe('invalidateContentCaches', () => {
  let client: QueryClient;

  beforeEach(async () => {
    await AsyncStorage.clear();
    client = new QueryClient();
  });

  afterEach(() => {
    client.clear();
  });

  it('clears the student content caches in both layers', async () => {
    await writeOffline('overview', { paths: [] });
    await writeOffline('challenges', []);
    await writeOffline('module:mod-a', { id: 'mod-a' });
    await writeOffline('lesson:les-a', { id: 'les-a' });
    await writeOffline('quiz:quiz-a', { id: 'quiz-a' });
    await writeOffline('challenge:chal-a', { id: 'chal-a' });
    await writeOffline('profile', { id: 'profile' });

    const queryFn = () => Promise.resolve('data');
    await Promise.all([
      client.prefetchQuery({ queryKey: ['learning', 'overview'], queryFn }),
      client.prefetchQuery({ queryKey: ['challenges', 'list'], queryFn }),
      client.prefetchQuery({ queryKey: ['quiz', 'quiz', 'quiz-a'], queryFn }),
      client.prefetchQuery({ queryKey: ['admin', 'stats'], queryFn }),
      client.prefetchQuery({ queryKey: ['profile'], queryFn }),
    ]);

    await invalidateContentCaches(client);

    for (const key of [
      'overview',
      'challenges',
      'module:mod-a',
      'lesson:les-a',
      'quiz:quiz-a',
      'challenge:chal-a',
    ]) {
      await expect(readOffline(key)).resolves.toBeNull();
    }
    // Unrelated cache entries survive.
    await expect(readOffline('profile')).resolves.toEqual({ id: 'profile' });

    expect(client.getQueryState(['learning', 'overview'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['challenges', 'list'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['quiz', 'quiz', 'quiz-a'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['admin', 'stats'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['profile'])?.isInvalidated).toBe(false);
  });
});
