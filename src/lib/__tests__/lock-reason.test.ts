import { describe, expect, it } from '@jest/globals';

import { lessonLockReason, moduleLockReason, pathLockReason } from '@/lib/lock-reason';
import type { LearningModule, LearningPath, Lesson } from '@/types';

function makeLesson(overrides: Partial<Lesson>): Lesson {
  return {
    id: 'les-phish-2',
    moduleId: 'mod-phishing',
    slug: 'check-the-sender',
    title: 'Check the sender',
    summary: 'Display names lie.',
    content: [],
    orderIndex: 2,
    estimatedMinutes: 5,
    xpReward: 40,
    isLocked: false,
    isCompleted: false,
    ...overrides,
  };
}

function makeModule(overrides: Partial<LearningModule>): LearningModule {
  return {
    id: 'mod-passwords',
    pathId: 'path-everyday-safety',
    slug: 'strong-passwords',
    title: 'Strong passwords',
    description: 'Length, uniqueness and a second lock on every account.',
    icon: 'key-round',
    orderIndex: 2,
    xpReward: 150,
    difficulty: 'beginner',
    lessonCount: 5,
    completedLessons: 0,
    isLocked: false,
    isCompleted: false,
    ...overrides,
  };
}

function makePath(overrides: Partial<LearningPath>): LearningPath {
  return {
    id: 'path-everyday-safety',
    slug: 'everyday-safety',
    title: 'Everyday safety',
    description: 'Spot scams, lock down your accounts and browse with confidence.',
    difficulty: 'beginner',
    icon: 'shield-check',
    orderIndex: 1,
    moduleCount: 2,
    completedModules: 0,
    ...overrides,
  };
}

describe('lock reasons', () => {
  it('returns no reason for unlocked content', () => {
    expect(lessonLockReason([makeLesson({ isLocked: false })], makeLesson({ isLocked: false }))).toBeNull();
    expect(moduleLockReason([makeModule({ isLocked: false })], makeModule({ isLocked: false }))).toBeNull();
  });

  it('explains how to unlock a locked lesson whose predecessor is incomplete', () => {
    const lessons = [
      makeLesson({ id: 'les-phish-1', orderIndex: 1, isCompleted: false, title: 'Spot the red flags' }),
      makeLesson({ id: 'les-phish-2', orderIndex: 2, isLocked: true }),
    ];

    expect(lessonLockReason(lessons, lessons[1]!)).toBe('Complete “Spot the red flags” to unlock this lesson.');
  });

  it('falls back to a module-level reason when the previous lesson is done', () => {
    const lessons = [makeLesson({ isLocked: true, isCompleted: true })];

    expect(lessonLockReason(lessons, lessons[0]!)).toBe('Complete the earlier lessons in this module to unlock.');
  });

  it('explains how to unlock a locked module', () => {
    const siblings = [
      makeModule({ id: 'mod-phishing', orderIndex: 1, isLocked: false, isCompleted: false, title: 'Phishing defense' }),
      makeModule({ id: 'mod-passwords', orderIndex: 2, isLocked: true, title: 'Strong passwords' }),
    ];

    expect(moduleLockReason(siblings, siblings[1]!)).toBe('Complete “Phishing defense” to unlock this module.');
  });

  it('falls back to a path-level reason when the module is the first of its path', () => {
    const siblings = [makeModule({ isLocked: true, orderIndex: 1 })];

    expect(moduleLockReason(siblings, siblings[0]!)).toBe('Complete the earlier paths to unlock this module.');
  });

  it('explains how to unlock a locked path', () => {
    const modules = [
      [makeModule({ isLocked: false, orderIndex: 1 })],
      [makeModule({ isLocked: true, orderIndex: 2 })],
    ];

    expect(pathLockReason([makePath({}), makePath({ id: 'path-practical-defense', title: 'Practical defense' })], modules, 1)).toBe(
      'Complete “Everyday safety” to unlock this path.',
    );
  });
});
