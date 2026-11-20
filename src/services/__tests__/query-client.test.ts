import { describe, expect, it } from '@jest/globals';

import { queryClient } from '@/services/query-client';

describe('queryClient revalidation defaults', () => {
  it('revalidates on window focus and reconnect so cached progress cannot go stale', () => {
    const defaults = queryClient.getDefaultOptions().queries;
    expect(defaults?.refetchOnWindowFocus).toBe(true);
    expect(defaults?.refetchOnReconnect).toBe(true);
  });
});
