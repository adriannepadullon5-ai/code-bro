import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { TimeoutError, withTimeout } from '../with-timeout';

describe('withTimeout', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns the original value when the promise settles first', async () => {
    jest.useFakeTimers();
    await expect(withTimeout(Promise.resolve('ready'), 1000)).resolves.toBe('ready');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('rejects with TimeoutError when the promise hangs', async () => {
    jest.useFakeTimers();
    const pending = withTimeout(new Promise<string>(() => {}), 1000);
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await jest.advanceTimersByTimeAsync(1000);
    await assertion;
    expect(jest.getTimerCount()).toBe(0);
  });
});
