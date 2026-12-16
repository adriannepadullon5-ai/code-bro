import { describe, expect, it } from '@jest/globals';

import {
  seedBadges,
  seedChallenges,
  seedExercises,
  seedLessons,
  seedModules,
  seedQuizQuestions,
  seedQuizzes,
} from '@/data/seed';
import { HINT_FREE_BONUS_XP } from '@/lib/exercise-runner';

const NEW_MODULE_IDS = [
  'mod-social-engineering',
  'mod-account-recovery',
  'mod-mobile-safety',
  'mod-malware-defense',
] as const;

const allowedCategories = ['phishing', 'passwords', 'web', 'network', 'forensics', 'social'];
const allowedAnswerTypes = ['multiple_choice', 'true_false', 'identification'];
const newModuleIdSet = new Set<string>(NEW_MODULE_IDS);
const NEW_CHALLENGE_IDS = new Set([
  'chal-social-payment',
  'chal-social-gift-card',
  'chal-social-callback',
  'chal-recovery-codes',
  'chal-recovery-reset',
  'chal-recovery-session',
  'chal-mobile-permissions',
  'chal-mobile-charger',
  'chal-mobile-autolock',
  'chal-malware-attachment',
  'chal-malware-scanner',
  'chal-malware-extension',
]);

const newModules = seedModules.filter((module) => newModuleIdSet.has(module.id));
const newLessons = seedLessons.filter((lesson) => newModuleIdSet.has(lesson.moduleId));
const newQuizzes = seedQuizzes.filter(
  (quiz) => quiz.moduleId !== null && newModuleIdSet.has(quiz.moduleId),
);
const newQuestions = seedQuizQuestions.filter((question) =>
  newQuizzes.some((quiz) => quiz.id === question.quizId),
);
const newChallenges = seedChallenges.filter((challenge) =>
  NEW_CHALLENGE_IDS.has(challenge.id),
);
const newExercises = seedExercises.filter((exercise) => newModuleIdSet.has(exercise.moduleId));
const newBadges = seedBadges.filter((badge) =>
  ['badge-social-spotter', 'badge-device-defender', 'badge-clean-machine'].includes(badge.id),
);

describe('content expansion', () => {
  it('adds the four new modules at the end of their paths', () => {
    expect(newModules.map((module) => module.id)).toEqual([...NEW_MODULE_IDS]);
    expect(newModules.every((module) => module.orderIndex >= 3)).toBe(true);
  });

  it('adds three lessons per module with the 40/40/50 XP ramp', () => {
    expect(newLessons).toHaveLength(12);
    for (const moduleId of NEW_MODULE_IDS) {
      const lessons = newLessons.filter((lesson) => lesson.moduleId === moduleId);
      expect(lessons).toHaveLength(3);
      expect(lessons.map((lesson) => lesson.orderIndex).sort()).toEqual([1, 2, 3]);
      expect(lessons.map((lesson) => lesson.xpReward).sort()).toEqual([40, 40, 50]);
    }
  });

  it('adds one untimed module quiz with eight questions per module', () => {
    expect(newQuizzes).toHaveLength(4);
    for (const quiz of newQuizzes) {
      expect(quiz.kind).toBe('module');
      expect(quiz.pathId).toBeNull();
      expect(quiz.timeLimitSeconds).toBeNull();
      expect(quiz.passScore).toBe(70);
      expect(quiz.xpReward).toBe(100);
      expect(newQuestions.filter((question) => question.quizId === quiz.id)).toHaveLength(8);
    }
    expect(newQuestions.every((question) => question.points === 10)).toBe(true);
  });

  it('adds twelve challenges with two paid hints each', () => {
    expect(newChallenges).toHaveLength(12);
    for (const challenge of newChallenges) {
      expect(allowedCategories).toContain(challenge.category);
      expect(allowedAnswerTypes).toContain(challenge.answerType);
      expect(challenge.hints.map((hint) => hint.pointCost)).toEqual([10, 20]);
      if (challenge.answerType === 'identification') {
        expect(challenge.options).toHaveLength(0);
      } else {
        expect(challenge.options.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(new Set(newChallenges.map((challenge) => challenge.answerType))).toEqual(
      new Set(allowedAnswerTypes),
    );
    expect(newChallenges.reduce((total, challenge) => total + challenge.points, 0)).toBe(1260);
  });

  it('adds four pattern-checked exercises with two hints each', () => {
    expect(newExercises).toHaveLength(4);
    for (const exercise of newExercises) {
      expect(exercise.id.startsWith('ex-prog-')).toBe(false);
      expect(exercise.language).toBe('javascript');
      expect(exercise.kind).toBe('code');
      expect(exercise.xpReward).toBe(60);
      expect(exercise.hints).toHaveLength(2);
      expect(exercise.validator.required?.length ?? 0).toBeGreaterThanOrEqual(2);
    }
  });

  it('adds the three new badges', () => {
    expect(newBadges.map((badge) => badge.id)).toEqual([
      'badge-social-spotter',
      'badge-device-defender',
      'badge-clean-machine',
    ]);
  });

  it('keeps every id unique across the whole curriculum', () => {
    const ids = [
      ...seedModules.map((module) => module.id),
      ...seedLessons.map((lesson) => lesson.id),
      ...seedQuizzes.map((quiz) => quiz.id),
      ...seedQuizQuestions.map((question) => question.id),
      ...seedChallenges.map((challenge) => challenge.id),
      ...newChallenges.flatMap((challenge) => challenge.hints.map((hint) => hint.id)),
      ...seedExercises.map((exercise) => exercise.id),
      ...seedBadges.map((badge) => badge.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('reports the expanded curriculum totals', () => {
    expect(seedModules).toHaveLength(12);
    expect(seedLessons).toHaveLength(28);
    expect(seedQuizzes).toHaveLength(7);
    expect(seedQuizQuestions).toHaveLength(62);
    expect(seedChallenges).toHaveLength(22);
    expect(seedExercises).toHaveLength(24);
    expect(seedBadges).toHaveLength(11);

    const baseXp =
      seedLessons.reduce((total, lesson) => total + lesson.xpReward, 0) +
      seedQuizzes.reduce((total, quiz) => total + quiz.xpReward, 0) +
      seedExercises.reduce((total, exercise) => total + exercise.xpReward, 0) +
      seedChallenges.reduce((total, challenge) => total + challenge.points, 0);
    const maxXp = baseXp + seedExercises.length * HINT_FREE_BONUS_XP;

    expect(baseXp).toBe(5740);
    expect(maxXp).toBe(6220);
  });
});
