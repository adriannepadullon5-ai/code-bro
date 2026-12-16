import { isProgrammingExerciseId } from '@/lib/programming';
import type { Exercise } from '@/types';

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
  codeStarter: 'badge-code-starter',
  bugSquasher: 'badge-bug-squasher',
  socialSpotter: 'badge-social-spotter',
  deviceDefender: 'badge-device-defender',
  cleanMachine: 'badge-clean-machine',
} as const;

export type BadgeId = (typeof BADGE_IDS)[keyof typeof BADGE_IDS];

type LessonBadgeInput = {
  moduleCompleted: boolean;
  streakCurrent: number;
  moduleId?: string;
};

/** Completing a lesson always earns First step, plus any milestone badges. */
export function lessonBadges({
  moduleCompleted,
  streakCurrent,
  moduleId,
}: LessonBadgeInput): BadgeId[] {
  const ids: BadgeId[] = [BADGE_IDS.firstLesson];
  if (moduleCompleted) ids.push(BADGE_IDS.moduleMaster);
  if (moduleCompleted && moduleId === 'mod-mobile-safety') ids.push(BADGE_IDS.deviceDefender);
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
  if (passed && !alreadyPassed && quizId === 'quiz-social-engineering') {
    ids.push(BADGE_IDS.socialSpotter);
  }
  if (passed && !alreadyPassed && quizId === 'quiz-malware-defense') {
    ids.push(BADGE_IDS.cleanMachine);
  }
  if (passed && percentage === 100) ids.push(BADGE_IDS.quizAce);
  if (streakCurrent >= 7) ids.push(BADGE_IDS.streak7);
  return ids;
}

type ExerciseBadgeInput = {
  streakCurrent: number;
  solvedExerciseIds?: string[];
  exercises?: Pick<Exercise, 'id' | 'kind'>[];
};

/**
 * Programming badges are earned by solved exercise ids, never by the current
 * submission alone, so practice passes cannot award them twice.
 */
export function exerciseBadges(input: number | ExerciseBadgeInput): BadgeId[] {
  const { streakCurrent, solvedExerciseIds = [], exercises = [] } =
    typeof input === 'number' ? { streakCurrent: input, solvedExerciseIds: [], exercises: [] } : input;
  const ids: BadgeId[] = [];

  if (solvedExerciseIds.some(isProgrammingExerciseId)) {
    ids.push(BADGE_IDS.codeStarter);
  }

  const fixBugIds = new Set(
    exercises.filter((exercise) => exercise.kind === 'fix-the-bug').map((exercise) => exercise.id),
  );
  const solvedFixBugs = solvedExerciseIds.filter((id) => fixBugIds.has(id)).length;
  if (solvedFixBugs >= 5) {
    ids.push(BADGE_IDS.bugSquasher);
  }

  if (streakCurrent >= 7) ids.push(BADGE_IDS.streak7);
  return ids;
}

/** Solving any challenge earns First catch; the streak badge is shared. */
export function challengeBadges(streakCurrent: number): BadgeId[] {
  const ids: BadgeId[] = [BADGE_IDS.firstCatch];
  if (streakCurrent >= 7) ids.push(BADGE_IDS.streak7);
  return ids;
}
