import type { XpEvent } from '@/types';

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Weekly leaderboard rule: sum xp_events from the last seven days, never the
 * lifetime profile XP. Negative (hint) events count, and the total is clamped
 * at zero so a week of hints cannot show a negative score.
 */
export function sumWeeklyXp(events: readonly XpEvent[], now: number = Date.now()): number {
  const cutoff = now - WEEK_MS;
  const total = events
    .filter((event) => {
      const at = Date.parse(event.createdAt);
      return Number.isFinite(at) && at >= cutoff && at <= now;
    })
    .reduce((sum, event) => sum + event.amount, 0);
  return Math.max(0, total);
}
