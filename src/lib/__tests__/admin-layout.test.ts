import { describe, expect, it } from '@jest/globals';

import { adminTableMode, leaderboardPodiumColumns, statGridColumns } from '../admin-layout';

describe('admin responsive layout', () => {
  it('uses one, two then four stat columns', () => {
    expect(statGridColumns(360)).toBe(1);
    expect(statGridColumns(599)).toBe(1);
    expect(statGridColumns(600)).toBe(2);
    expect(statGridColumns(1099)).toBe(2);
    expect(statGridColumns(1100)).toBe(4);
    expect(statGridColumns(1280)).toBe(4);
  });

  it('stacks the leaderboard podium below 600 and uses three columns above', () => {
    expect(leaderboardPodiumColumns(360)).toBe(1);
    expect(leaderboardPodiumColumns(599)).toBe(1);
    expect(leaderboardPodiumColumns(600)).toBe(3);
    expect(leaderboardPodiumColumns(1280)).toBe(3);
  });

  it('switches admin tables to stacked cards below 900', () => {
    expect(adminTableMode(360)).toBe('cards');
    expect(adminTableMode(767)).toBe('cards');
    expect(adminTableMode(768)).toBe('cards');
    expect(adminTableMode(899)).toBe('cards');
    expect(adminTableMode(900)).toBe('table');
    expect(adminTableMode(1280)).toBe('table');
  });
});
