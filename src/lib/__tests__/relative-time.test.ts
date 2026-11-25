import { describe, expect, it } from '@jest/globals';

import { relativeTime } from '../relative-time';

const NOW = Date.parse('2026-11-24T12:00:00.000Z');

describe('relativeTime', () => {
  it('handles invalid timestamps', () => {
    expect(relativeTime('not-a-date', NOW)).toBe('—');
  });

  it('describes fresh entries', () => {
    expect(relativeTime('2026-11-24T11:59:40.000Z', NOW)).toBe('just now');
    expect(relativeTime('2026-11-24T11:58:30.000Z', NOW)).toBe('1m ago');
  });

  it('describes hours, days and weeks', () => {
    expect(relativeTime('2026-11-24T09:00:00.000Z', NOW)).toBe('3h ago');
    expect(relativeTime('2026-11-22T12:00:00.000Z', NOW)).toBe('2d ago');
    expect(relativeTime('2026-11-10T12:00:00.000Z', NOW)).toBe('2w ago');
  });

  it('falls back to a date for older entries', () => {
    expect(relativeTime('2026-01-02T12:00:00.000Z', NOW)).toBe('Jan 2');
  });
});
