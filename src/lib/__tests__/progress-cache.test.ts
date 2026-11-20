import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { clearProgressOfflineCaches, invalidateProgressQueries } from '@/lib/progress-cache';

describe('progress cache invalidation', () => {
  let client: QueryClient;

  beforeEach(async () => {
    await AsyncStorage.clear();
    client = new QueryClient();
  });

  it('clears every offline key that can hold progress, keeping unrelated content', async () => {
    for (const key of [
      'progress',
      'overview',
      'challenges',
      'challenge:chal-pass-reuse',
      'module:mod-phishing',
      'lesson:les-phish-1',
      'quiz:quiz-phishing',
      'content:paths',
    ]) {
      await AsyncStorage.setItem(`codebro.offline.${key}`, JSON.stringify({ key }));
    }

    await clearProgressOfflineCaches();

    const remaining = await AsyncStorage.getAllKeys();
    expect(remaining).toEqual(['codebro.offline.content:paths']);
  });

  it('invalidates the progress, learning, challenge and gamification query families', () => {
    const invalidate = jest.spyOn(client, 'invalidateQueries').mockResolvedValue();

    invalidateProgressQueries(client);

    const keys = invalidate.mock.calls.map((call) => call[0]?.queryKey);
    expect(keys).toContainEqual(['progress']);
    expect(keys).toContainEqual(['learning']);
    expect(keys).toContainEqual(['challenges']);
    expect(keys).toContainEqual(['gamification']);
  });
});
