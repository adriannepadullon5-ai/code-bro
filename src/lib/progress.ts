import { addDaysIso, buildStreakWeek, todayIso } from '@/lib/streak';
import { levelForXp, xpIntoLevel, xpToNextLevel, XP_PER_LEVEL } from '@/lib/xp';
import type { ProgressData, ProgressSnapshot } from '@/types';

/**
 * Current streak derived from the same `activity_days` that draw the week strip.
 * A day counts up to today, or up to yesterday before today's activity exists;
 * any gap resets the count. This keeps the headline number and the checked days
 * in agreement on every screen.
 */
export function currentStreakFromDays(
  activityDays: readonly string[],
  today: string = todayIso(),
): number {
  const active = new Set(activityDays);
  let cursor = active.has(today) ? today : addDaysIso(today, -1);
  if (!active.has(cursor)) return 0;
  let count = 0;
  while (active.has(cursor)) {
    count += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return count;
}

/**
 * Shared formulas for every progress number in the app. All screens receive
 * the output of this function through the single `useProgress` query, so counts,
 * percentages and the continue target cannot drift between them.
 */
export function deriveProgress(data: ProgressData, today: string = todayIso()): ProgressSnapshot {
  const modules = [...data.modules].sort((a, b) => a.orderIndex - b.orderIndex);
  const moduleOrder = new Map(modules.map((module, index) => [module.id, index]));
  const lessons = [...data.lessons].sort((a, b) => {
    const moduleDiff = (moduleOrder.get(a.moduleId) ?? 0) - (moduleOrder.get(b.moduleId) ?? 0);
    return moduleDiff !== 0 ? moduleDiff : a.orderIndex - b.orderIndex;
  });

  const modulesDone = modules.filter((module) => module.isCompleted).length;
  const continueLesson = lessons.find((lesson) => !lesson.isCompleted && !lesson.isLocked) ?? null;
  const continueModule = continueLesson
    ? modules.find((module) => module.id === continueLesson.moduleId) ?? null
    : null;
  const week = buildStreakWeek(data.activityDays, today);
  const xp = data.profile.xp;

  return {
    ...data,
    xp,
    level: levelForXp(xp),
    xpIntoLevel: xpIntoLevel(xp),
    xpToNextLevel: xpToNextLevel(xp),
    xpPerLevel: XP_PER_LEVEL,
    modulesDone,
    modulesTotal: modules.length,
    pathProgress: modules.length === 0 ? 0 : modulesDone / modules.length,
    lessonsDone: lessons.filter((lesson) => lesson.isCompleted).length,
    lessonsTotal: lessons.length,
    challengesSolved: data.challenges.filter((challenge) => challenge.isSolved).length,
    challengesTotal: data.challenges.length,
    badgesEarned: data.badges.filter((badge) => Boolean(badge.earnedAt)).length,
    badgesTotal: data.badges.length,
    streakCurrent: currentStreakFromDays(data.activityDays, today),
    streakLongest: data.profile.streakLongest,
    today,
    weekDays: week.weekDays,
    weekCompleted: week.weekCompleted,
    continueLesson,
    continueModule,
  };
}
