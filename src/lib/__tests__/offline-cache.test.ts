import AsyncStorage from '@react-native-async-storage/async-storage';

import { readOffline, removeOffline, writeOffline } from '@/lib/offline-cache';

describe('offline read cache', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips values through the cache', async () => {
    await writeOffline('module:mod-phishing', { id: 'mod-phishing' });
    await expect(readOffline<{ id: string }>('module:mod-phishing')).resolves.toEqual({
      id: 'mod-phishing',
    });
  });

  it('returns null for missing keys', async () => {
    await expect(readOffline('module:missing')).resolves.toBeNull();
  });

  it('returns null for corrupted cache entries', async () => {
    await AsyncStorage.setItem('codebro.offline.module:broken', '{not-json');
    await expect(readOffline('module:broken')).resolves.toBeNull();
  });

  it('removes cached entries', async () => {
    await writeOffline('overview', { paths: [] });
    await removeOffline('overview');
    await expect(readOffline('overview')).resolves.toBeNull();
  });
});
