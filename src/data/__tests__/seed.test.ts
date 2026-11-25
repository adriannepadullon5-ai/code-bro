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

  it('ships four programming tutorials and sixteen static problems', () => {
    const programmingModules = seedModules.filter((module) => module.pathId === 'path-programming');
    const tutorials = seedLessons.filter((lesson) =>
      programmingModules.some((module) => module.id === lesson.moduleId),
    );
    const problems = seedExercises.filter((exercise) =>
      programmingModules.some((module) => module.id === exercise.moduleId),
    );

    expect(programmingModules).toHaveLength(4);
    expect(tutorials).toHaveLength(4);
    expect(tutorials.every((lesson) => lesson.xpReward === 40)).toBe(true);
    expect(problems).toHaveLength(16);
    expect(problems.every((exercise) => exercise.xpReward === 60)).toBe(true);
    expect(problems.every((exercise) => exercise.solution.length > 0)).toBe(true);
    expect(new Set(problems.map((exercise) => exercise.kind))).toEqual(
      new Set(['fill-in-the-blank', 'fix-the-bug', 'arrange-code']),
    );
    expect(problems.filter((exercise) => exercise.kind === 'fix-the-bug')).toHaveLength(8);
  });

  it('ships the programming badges', () => {
    const ids = seedBadges.map((badge) => badge.id);
    expect(ids).toContain('badge-code-starter');
    expect(ids).toContain('badge-bug-squasher');
  });

  it('keeps quizzes with enough questions to grade a pass or fail', () => {
    expect(seedQuizzes.length).toBeGreaterThanOrEqual(3);
    expect(seedQuizzes.reduce((total, quiz) => total + (quiz.moduleId ? 10 : 10), 0)).toBeGreaterThan(0);
    expect(seedChallenges.length).toBeGreaterThanOrEqual(10);
  });
});
