import type { Leaderboard } from '@/types';

/** Central query-key factories so invalidation helpers cannot drift from hooks. */
export const progressKeys = {
  all: ['progress'] as const,
  snapshot: () => [...progressKeys.all, 'snapshot'] as const,
};

export const learningKeys = {
  all: ['learning'] as const,
  overview: () => [...learningKeys.all, 'overview'] as const,
  programming: () => [...learningKeys.all, 'programming'] as const,
  module: (moduleId: string) => [...learningKeys.all, 'module', moduleId] as const,
  lesson: (lessonId: string) => [...learningKeys.all, 'lesson', lessonId] as const,
};

export const challengeKeys = {
  all: ['challenges'] as const,
  list: () => [...challengeKeys.all, 'list'] as const,
  detail: (challengeId: string) => [...challengeKeys.all, 'detail', challengeId] as const,
};

export const gamificationKeys = {
  all: ['gamification'] as const,
  streak: () => [...gamificationKeys.all, 'streak'] as const,
  leaderboard: (scope: Leaderboard['scope']) =>
    [...gamificationKeys.all, 'leaderboard', scope] as const,
  badges: () => [...gamificationKeys.all, 'badges'] as const,
  modules: () => [...gamificationKeys.all, 'modules'] as const,
};

export const quizKeys = {
  all: ['quiz'] as const,
  quiz: (quizId: string) => [...quizKeys.all, 'quiz', quizId] as const,
  attempt: (attemptId: string) => [...quizKeys.all, 'attempt', attemptId] as const,
  result: (attemptId: string) => [...quizKeys.all, 'result', attemptId] as const,
};

export const exerciseKeys = {
  all: ['exercise'] as const,
  detail: (exerciseId: string) => [...exerciseKeys.all, 'detail', exerciseId] as const,
};
