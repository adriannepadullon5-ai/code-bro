import { describe, expect, it } from '@jest/globals';

import { currentStreakFromDays, deriveProgress } from '@/lib/progress';
import type {
  Badge,
  Challenge,
  LearningModule,
  Lesson,
  LearningPath,
  Profile,
  ProgressData,
} from '@/types';

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'u1',
    email: 'learner@example.com',
    displayName: 'Learner',
    initials: 'L',
    skillLevel: 'beginner',
    interests: ['Phishing & scams'],
    xp: 240,
    level: 1,
    streakCurrent: 1,
    streakLongest: 7,
    lastActiveOn: '2026-11-20',
    themePreference: 'system',
    notificationsEnabled: true,
    isAdmin: false,
    deletionRequestedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function module(id: string, orderIndex: number, completedLessons: number, lessonCount: number): LearningModule {
  return {
    id,
    pathId: 'path-everyday-safety',
    slug: id,
    title: id,
    description: '',
    icon: 'shield',
    orderIndex,
    xpReward: 40,
    difficulty: 'beginner',
    lessonCount,
    completedLessons,
    isLocked: false,
    isCompleted: completedLessons === lessonCount,
  };
}

function lesson(id: string, moduleId: string, orderIndex: number, isCompleted: boolean, isLocked = false): Lesson {
  return {
    id,
    moduleId,
    slug: id,
    title: id,
    summary: '',
    content: [],
    orderIndex,
    estimatedMinutes: 3,
    xpReward: 40,
    isLocked,
    isCompleted,
  };
}

function challenge(id: string, isSolved: boolean): Challenge {
  return {
    id,
    slug: id,
    title: id,
    category: 'phishing',
    difficulty: 'beginner',
    answerType: 'identification',
    options: [],
    points: 100,
    prompt: '',
    estimatedMinutes: 3,
    isSolved,
    hints: [],
  };
}

function badge(id: string, earned: boolean): Badge {
  return {
    id,
    slug: id,
    title: id,
    description: '',
    icon: 'award',
    earnedAt: earned ? '2026-11-20T00:00:00.000Z' : null,
  };
}

function data(overrides: Partial<ProgressData> = {}): ProgressData {
  const paths: LearningPath[] = [
    {
      id: 'path-everyday-safety',
      slug: 'everyday-safety',
      title: 'Everyday safety',
      description: '',
      difficulty: 'beginner',
      icon: 'shield',
      orderIndex: 0,
      moduleCount: 3,
      completedModules: 1,
    },
  ];
  return {
    profile: profile(),
    paths,
    modules: [module('mod-a', 0, 2, 2), module('mod-b', 1, 1, 2), module('mod-c', 2, 0, 2)],
    lessons: [
      lesson('les-a1', 'mod-a', 0, true),
      lesson('les-a2', 'mod-a', 1, true),
      lesson('les-b1', 'mod-b', 0, true),
      lesson('les-b2', 'mod-b', 1, false),
      lesson('les-c1', 'mod-c', 0, false, true),
      lesson('les-c2', 'mod-c', 1, false, true),
    ],
    challenges: Array.from({ length: 10 }, (_, index) => challenge(`chal-${index}`, index === 0)),
    badges: [badge('b1', true), badge('b2', true), badge('b3', false)],
    activityDays: ['2026-11-20'],
    ...overrides,
  };
}

describe('deriveProgress — single source of truth formulas', () => {
  it('derives module and path counts from the module records, with no hardcoded total of 6', () => {
    const snapshot = deriveProgress(data(), '2026-11-20');
    expect(snapshot.modulesDone).toBe(1);
    expect(snapshot.modulesTotal).toBe(3);
    expect(snapshot.pathProgress).toBeCloseTo(1 / 3);
  });

  it('derives the continue target as the first incomplete, unlocked lesson in order', () => {
    const snapshot = deriveProgress(data(), '2026-11-20');
    expect(snapshot.continueLesson?.id).toBe('les-b2');
    expect(snapshot.continueModule?.id).toBe('mod-b');
  });

  it('derives challenges, badges, XP and level from the same records', () => {
    const snapshot = deriveProgress(data(), '2026-11-20');
    expect(snapshot.challengesSolved).toBe(1);
    expect(snapshot.challengesTotal).toBe(10);
    expect(snapshot.badgesEarned).toBe(2);
    expect(snapshot.badgesTotal).toBe(3);
    expect(snapshot.xp).toBe(240);
    expect(snapshot.level).toBe(1);
    expect(snapshot.xpIntoLevel).toBe(240);
    expect(snapshot.xpToNextLevel).toBe(260);
  });

  it('uses XP_PER_LEVEL for the level denominator, never a literal 500 in the UI', () => {
    const snapshot = deriveProgress(data({ profile: profile({ xp: 1250 }) }), '2026-11-20');
    expect(snapshot.level).toBe(3);
    expect(snapshot.xpPerLevel).toBe(500);
    expect(snapshot.xpIntoLevel).toBe(250);
  });

  it('shows exactly one checked day with today highlighted for a one-day streak', () => {
    const snapshot = deriveProgress(data(), '2026-11-20');
    expect(snapshot.streakCurrent).toBe(1);
    expect(snapshot.weekDays.filter((day) => day.completed)).toHaveLength(1);
    expect(snapshot.weekDays.find((day) => day.isToday)?.label).toBe('Fri');
    expect(snapshot.weekDays.find((day) => day.isToday)?.completed).toBe(true);
    expect(snapshot.weekCompleted).toBe(1);
  });

  it('handles a week boundary without shifting days into the wrong week', () => {
    const snapshot = deriveProgress(
      data({ activityDays: ['2026-11-16', '2026-11-22'] }),
      '2026-11-22',
    );
    expect(snapshot.weekDays[0]?.label).toBe('Mon');
    expect(snapshot.weekDays[6]?.label).toBe('Sun');
    expect(snapshot.weekDays.filter((day) => day.completed).map((day) => day.date)).toEqual([
      '2026-11-16',
      '2026-11-22',
    ]);
    expect(snapshot.streakCurrent).toBe(1);
  });

  it('handles a missed day by breaking the streak', () => {
    const snapshot = deriveProgress(
      data({ activityDays: ['2026-11-17', '2026-11-19'] }),
      '2026-11-20',
    );
    expect(snapshot.streakCurrent).toBe(1);
    expect(snapshot.weekCompleted).toBe(2);
  });

  it('reports zero activity when there are no activity days', () => {
    expect(currentStreakFromDays([], '2026-11-20')).toBe(0);
    const snapshot = deriveProgress(data({ activityDays: [] }), '2026-11-20');
    expect(snapshot.streakCurrent).toBe(0);
  });
});
