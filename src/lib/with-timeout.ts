export class TimeoutError extends Error {
  constructor(durationMs: number) {
    super(`Timed out after ${durationMs}ms.`);
    this.name = 'TimeoutError';
  }
}

/**
 * Rejects if `promise` has not settled within `durationMs`. The timer is always
 * cleared so a fast response cannot keep a timer (or Jest test) alive.
 */
export function withTimeout<T>(promise: Promise<T>, durationMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(durationMs)), durationMs);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}
