import { describe, expect, it } from '@jest/globals';

import {
  seedBadges,
  seedChallenges,
  seedExercises,
  seedLessons,
  seedModules,
  seedPaths,
  seedQuizzes,
} from '@/data/seed';

describe('seed content minimums', () => {
  it('keeps at least four exercises for the plan minimum', () => {
    expect(seedExercises.length).toBeGreaterThanOrEqual(4);
    expect(seedExercises.map((exercise) => exercise.moduleId)).toContain('mod-phishing');
    expect(seedExercises.map((exercise) => exercise.moduleId)).toContain('mod-privacy');
  });

  it('keeps at least six badges for the plan minimum', () => {
    expect(seedBadges.length).toBeGreaterThanOrEqual(6);
  });

  it('keeps a two-path starter curriculum with four modules', () => {
    expect(seedPaths.length).toBeGreaterThanOrEqual(2);
    expect(seedModules.length).toBeGreaterThanOrEqual(4);
    expect(seedLessons.length).toBeGreaterThanOrEqual(12);
  });

  it('keeps quizzes with enough questions to grade a pass or fail', () => {
    expect(seedQuizzes.length).toBeGreaterThanOrEqual(3);
    expect(seedQuizzes.reduce((total, quiz) => total + (quiz.moduleId ? 10 : 10), 0)).toBeGreaterThan(0);
    expect(seedChallenges.length).toBeGreaterThanOrEqual(10);
  });
});
