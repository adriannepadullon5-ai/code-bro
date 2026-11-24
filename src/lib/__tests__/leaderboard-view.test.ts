import { describe, expect, it } from '@jest/globals';

import { toLeaderboardView } from '@/lib/leaderboard-view';
import type { Leaderboard, LeaderboardOverview } from '@/types';

function overview(patch: Partial<LeaderboardOverview> = {}): LeaderboardOverview {
  return {
    period_start: '2026-11-18T00:00:00.000Z',
    period_end: '2026-11-24T00:00:00.000Z',
    participants: 3,
    me: {
      rank: 2,
      xp: 320,
      level: 1,
      xp_to_next: 180,
      rank_change: 1,
      visible: true,
    },
    entries: [
      {
        rank: 1,
        display_name: 'kianpanuayan',
        initials: 'KP',
        xp: 500,
        level: 2,
        rank_change: 0,
        is_current_user: false,
      },
      {
        rank: 2,
        display_name: 'adrianne',
        initials: 'A',
        xp: 320,
        level: 1,
        rank_change: 1,
        is_current_user: true,
      },
      {
        rank: 2,
        display_name: 'padullonadrianne',
        initials: 'PA',
        xp: 320,
        level: 1,
        rank_change: -1,
        is_current_user: false,
      },
    ],
    ...patch,
  };
}

function asLeaderboard(data: LeaderboardOverview): Leaderboard {
  return {
    scope: 'weekly',
    entries: data.entries.map((entry) => ({
      rank: entry.rank,
      displayName: entry.display_name,
      initials: entry.initials,
      xp: entry.xp,
      isCurrentUser: entry.is_current_user,
    })),
    currentUserRank: data.me.rank,
    overview: data,
  };
}

describe('toLeaderboardView', () => {
  it('maps the overview payload without exposing private fields', () => {
    const view = toLeaderboardView(asLeaderboard(overview()));
    expect(view.source).toBe('overview');
    expect(view.periodStart).toBe('2026-11-18T00:00:00.000Z');
    expect(view.periodEnd).toBe('2026-11-24T00:00:00.000Z');
    expect(view.participants).toBe(3);
    expect(view.me).toEqual({
      rank: 2,
      xp: 320,
      level: 1,
      xpToNext: 180,
      rankChange: 1,
      visible: true,
      displayName: 'adrianne',
      initials: 'A',
    });
    expect(view.entries).toHaveLength(3);
    expect(JSON.stringify(view)).not.toContain('@');
    expect(JSON.stringify(view)).not.toContain('user_id');
  });

  it('uses the server xp_to_next verbatim, including the 180 XP example', () => {
    expect(toLeaderboardView(asLeaderboard(overview())).me.xpToNext).toBe(180);
  });

  it('detects a gap before the around-me window from the rank jump', () => {
    const data = overview({
      participants: 24,
      entries: [
        {
          rank: 1,
          display_name: 'Leader',
          initials: 'L',
          xp: 900,
          level: 3,
          rank_change: null,
          is_current_user: false,
        },
        {
          rank: 18,
          display_name: 'Around Me',
          initials: 'AM',
          xp: 90,
          level: 1,
          rank_change: -2,
          is_current_user: true,
        },
      ],
      me: {
        rank: 18,
        xp: 90,
        level: 1,
        xp_to_next: 10,
        rank_change: -2,
        visible: true,
      },
    });
    const view = toLeaderboardView(asLeaderboard(data));
    expect(view.gapBefore).toEqual([18]);
  });

  it('does not mark a gap for ties or consecutive ranks', () => {
    expect(toLeaderboardView(asLeaderboard(overview())).gapBefore).toEqual([]);
  });

  it('falls back to the legacy payload with no rank change or xp_to_next', () => {
    const legacy: Leaderboard = {
      scope: 'weekly',
      entries: [
        { rank: 1, displayName: 'Leader', initials: 'L', xp: 500, isCurrentUser: false },
        { rank: 2, displayName: 'You', initials: 'Y', xp: 320, isCurrentUser: true },
      ],
      currentUserRank: 2,
    };
    const view = toLeaderboardView(legacy);
    expect(view.source).toBe('legacy');
    expect(view.me.rankChange).toBeNull();
    expect(view.me.xpToNext).toBeNull();
    expect(view.periodStart).toBeNull();
    expect(view.entries[1]?.isCurrentUser).toBe(true);
  });

  it('handles an unranked zero-XP caller', () => {
    const view = toLeaderboardView(
      asLeaderboard(
        overview({
          participants: 0,
          me: {
            rank: null,
            xp: 0,
            level: 1,
            xp_to_next: null,
            rank_change: null,
            visible: true,
          },
          entries: [],
        }),
      ),
    );
    expect(view.me.rank).toBeNull();
    expect(view.entries).toEqual([]);
  });
});
