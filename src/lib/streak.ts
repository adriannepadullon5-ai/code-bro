import type { StreakDay, StreakMilestone, StreakSummary } from '@/types';

export type StreakState = {
  streakCurrent: number;
  streakLongest: number;
  lastActiveOn: string | null;
};

export type StreakResult = StreakState & {
  /** False when the activity happened on the same day as the last one. */
  advanced: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Local calendar date as YYYY-MM-DD (not UTC, so “today” matches the device). */
export function todayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dayNumber(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [, year, month, day] = match;
  const value = Date.UTC(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(value) ? null : Math.floor(value / DAY_MS);
}

/**
 * Streak rules:
 * - first activity ever → 1
 * - same day → unchanged
 * - exactly one day later → +1
 * - a gap of two or more days (or a bad date) → reset to 1
 */
export function advanceStreak(state: StreakState, today: string = todayIso()): StreakResult {
  const current = Math.max(0, Math.floor(state.streakCurrent || 0));
  const longest = Math.max(current, Math.floor(state.streakLongest || 0));

  if (!state.lastActiveOn) {
    return {
      streakCurrent: 1,
      streakLongest: Math.max(longest, 1),
      lastActiveOn: today,
      advanced: true,
    };
  }

  if (state.lastActiveOn === today) {
    return {
      streakCurrent: Math.max(current, 1),
      streakLongest: longest,
      lastActiveOn: today,
      advanced: false,
    };
  }

  const previous = dayNumber(state.lastActiveOn);
  const currentDay = dayNumber(today);

  if (previous === null || currentDay === null) {
    return {
      streakCurrent: 1,
      streakLongest: Math.max(longest, 1),
      lastActiveOn: today,
      advanced: true,
    };
  }

  const gap = currentDay - previous;
  const next = gap === 1 ? Math.max(current, 0) + 1 : 1;

  return {
    streakCurrent: next,
    streakLongest: Math.max(longest, next),
    lastActiveOn: today,
    advanced: true,
  };
}

export const STREAK_MILESTONES = [3, 7, 14, 30] as const;

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function isoParts(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function isoFromUtcMs(value: number): string {
  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Adds (or subtracts) whole calendar days without timezone drift. */
export function addDaysIso(iso: string, days: number): string {
  const parts = isoParts(iso);
  if (!parts) return iso;
  const base = Date.UTC(parts.year, parts.month - 1, parts.day);
  return isoFromUtcMs(base + days * DAY_MS);
}

/** Monday-first start of the week containing `iso`. */
export function startOfWeekIso(iso: string): string {
  const parts = isoParts(iso);
  if (!parts) return iso;
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  const offset = (weekday + 6) % 7;
  return addDaysIso(iso, -offset);
}

/** Builds the Mon–Sun calendar used by the streak screen. */
export function buildStreakWeek(
  activityDays: readonly string[],
  today: string = todayIso(),
): { weekStart: string; weekEnd: string; weekDays: StreakDay[]; weekCompleted: number } {
  const completed = new Set(activityDays);
  const weekStart = startOfWeekIso(today);
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = addDaysIso(weekStart, index);
    const parts = isoParts(date);
    const weekday = parts
      ? new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
      : 0;
    return {
      date,
      label: WEEKDAY_LABELS[weekday]!,
      completed: completed.has(date),
      isToday: date === today,
    } satisfies StreakDay;
  });
  return {
    weekStart,
    weekEnd: weekDays[6]!.date,
    weekDays,
    weekCompleted: weekDays.filter((day) => day.completed).length,
  };
}

export function streakMilestones(streakCurrent: number): StreakMilestone[] {
  return STREAK_MILESTONES.map((days) => ({ days, earned: streakCurrent >= days }));
}

/** The next milestone to chase, or the final one once every milestone is earned. */
export function nextStreakMilestone(streakCurrent: number): number {
  return (
    STREAK_MILESTONES.find((days) => streakCurrent < days) ??
    STREAK_MILESTONES[STREAK_MILESTONES.length - 1]!
  );
}

export function buildStreakSummary(
  state: StreakState,
  activityDays: readonly string[],
  today: string = todayIso(),
): StreakSummary {
  const week = buildStreakWeek(activityDays, today);
  return {
    streakCurrent: Math.max(0, state.streakCurrent),
    streakLongest: Math.max(0, state.streakLongest),
    lastActiveOn: state.lastActiveOn,
    today,
    ...week,
    milestones: streakMilestones(state.streakCurrent),
    nextMilestone: nextStreakMilestone(state.streakCurrent),
  };
}
