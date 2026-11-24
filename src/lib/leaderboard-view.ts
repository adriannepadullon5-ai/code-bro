import { levelForXp } from '@/lib/xp';
import type { Leaderboard, LeaderboardOverview, LeaderboardOverviewEntry } from '@/types';

export type LeaderboardViewEntry = {
  rank: number;
  displayName: string;
  initials: string;
  xp: number;
  level: number;
  rankChange: number | null;
  isCurrentUser: boolean;
};

export type LeaderboardView = {
  source: 'overview' | 'legacy';
  periodStart: string | null;
  periodEnd: string | null;
  participants: number;
  me: {
    rank: number | null;
    xp: number;
    level: number;
    xpToNext: number | null;
    rankChange: number | null;
    visible: boolean;
    displayName: string | null;
    initials: string | null;
  };
  entries: LeaderboardViewEntry[];
  /** Ranks that open a skipped window before the around-me slice. */
  gapBefore: number[];
};

/** Wraps an overview payload in the legacy shape every caller already knows. */
export function leaderboardFromOverview(
  overview: LeaderboardOverview,
  scope: Leaderboard['scope'],
): Leaderboard {
  return {
    scope,
    entries: overview.entries.map((entry) => ({
      rank: entry.rank,
      displayName: entry.display_name,
      initials: entry.initials,
      xp: entry.xp,
      isCurrentUser: entry.is_current_user,
    })),
    currentUserRank: overview.me.rank,
    overview,
  };
}

function viewEntry(entry: LeaderboardOverviewEntry): LeaderboardViewEntry {
  return {
    rank: entry.rank,
    displayName: entry.display_name,
    initials: entry.initials,
    xp: entry.xp,
    level: entry.level,
    rankChange: entry.rank_change,
    isCurrentUser: entry.is_current_user,
  };
}

/**
 * Single projection for the screen. The overview RPC is authoritative; the
 * legacy leaderboard payload is still supported for deployments that have not
 * applied M15 yet, with rank movement and XP-to-next left unset.
 */
export function toLeaderboardView(data: Leaderboard): LeaderboardView {
  const overview = data.overview;
  if (!overview) {
    const me = data.entries.find((entry) => entry.isCurrentUser) ?? null;
    return {
      source: 'legacy',
      periodStart: null,
      periodEnd: null,
      participants: data.entries.filter((entry) => entry.xp > 0).length,
      me: {
        rank: data.currentUserRank,
        xp: me?.xp ?? 0,
        level: me ? levelForXp(me.xp) : 1,
        xpToNext: null,
        rankChange: null,
        visible: true,
        displayName: me?.displayName ?? null,
        initials: me?.initials ?? null,
      },
      entries: data.entries.map((entry) => ({
        rank: entry.rank,
        displayName: entry.displayName,
        initials: entry.initials,
        xp: entry.xp,
        level: levelForXp(entry.xp),
        rankChange: null,
        isCurrentUser: entry.isCurrentUser,
      })),
      gapBefore: gaps(data.entries.map((entry) => entry.rank)),
    };
  }

  const ownEntry = overview.entries.find((entry) => entry.is_current_user) ?? null;
  return {
    source: 'overview',
    periodStart: overview.period_start,
    periodEnd: overview.period_end,
    participants: overview.participants,
    me: {
      rank: overview.me.rank,
      xp: overview.me.xp,
      level: overview.me.level,
      xpToNext: overview.me.xp_to_next,
      rankChange: overview.me.rank_change,
      visible: overview.me.visible,
      displayName: ownEntry?.display_name ?? null,
      initials: ownEntry?.initials ?? null,
    },
    entries: overview.entries.map(viewEntry),
    gapBefore: gaps(overview.entries.map((entry) => entry.rank)),
  };
}

function gaps(ranks: number[]): number[] {
  const result: number[] = [];
  for (let index = 1; index < ranks.length; index += 1) {
    const previous = ranks[index - 1]!;
    const current = ranks[index]!;
    if (current > previous + 1) result.push(current);
  }
  return result;
}
