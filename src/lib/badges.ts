/**
 * Badge criteria live here so the demo backend, Supabase RPCs and tests all
 * describe the same rules. SQL mirrors these checks in schema.sql.
 */
export const BADGE_IDS = {
  firstLesson: 'badge-first-lesson',
  phishSpotter: 'badge-phish-spotter',
  streak7: 'badge-streak-7',
  quizAce: 'badge-quiz-ace',
  moduleMaster: 'badge-module-master',
  firstCatch: 'badge-first-catch',
} as const;

export type BadgeId = (typeof BADGE_IDS)[keyof typeof BADGE_IDS];

type LessonBadgeInput = {
  moduleCompleted: boolean;
  streakCurrent: number;
};

/** Completing a lesson always earns First step, plus any milestone badges. */
export function lessonBadges({ moduleCompleted, streakCurrent }: LessonBadgeInput): BadgeId[] {
  const ids: BadgeId[] = [BADGE_IDS.firstLesson];
  if (moduleCompleted) ids.push(BADGE_IDS.moduleMaster);
  if (streakCurrent >= 7) ids.push(BADGE_IDS.streak7);
  return ids;
}

type QuizBadgeInput = {
  quizId: string;
  passed: boolean;
  percentage: number;
  alreadyPassed: boolean;
  streakCurrent: number;
};

export function quizBadges({
  quizId,
  passed,
  percentage,
  alreadyPassed,
  streakCurrent,
}: QuizBadgeInput): BadgeId[] {
  const ids: BadgeId[] = [];
  if (passed && !alreadyPassed && quizId === 'quiz-phishing') {
    ids.push(BADGE_IDS.phishSpotter);
  }
  if (passed && percentage === 100) ids.push(BADGE_IDS.quizAce);
  if (streakCurrent >= 7) ids.push(BADGE_IDS.streak7);
  return ids;
}

export function exerciseBadges(streakCurrent: number): BadgeId[] {
  return streakCurrent >= 7 ? [BADGE_IDS.streak7] : [];
}

/** Solving any challenge earns First catch; the streak badge is shared. */
export function challengeBadges(streakCurrent: number): BadgeId[] {
  const ids: BadgeId[] = [BADGE_IDS.firstCatch];
  if (streakCurrent >= 7) ids.push(BADGE_IDS.streak7);
  return ids;
}
