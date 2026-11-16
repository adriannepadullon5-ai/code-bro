import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import type { Badge, Leaderboard, StreakSummary } from '@/types';

export const gamificationKeys = {
  all: ['gamification'] as const,
  streak: () => [...gamificationKeys.all, 'streak'] as const,
  leaderboard: (scope: Leaderboard['scope']) =>
    [...gamificationKeys.all, 'leaderboard', scope] as const,
  badges: () => [...gamificationKeys.all, 'badges'] as const,
  modules: () => [...gamificationKeys.all, 'modules'] as const,
};

export function useStreak() {
  return useQuery<StreakSummary>({
    queryKey: gamificationKeys.streak(),
    queryFn: () => getBackend().gamification.getStreak(),
  });
}

export function useLeaderboard(scope: Leaderboard['scope']) {
  return useQuery<Leaderboard>({
    queryKey: gamificationKeys.leaderboard(scope),
    queryFn: () => getBackend().gamification.getLeaderboard(scope),
  });
}

export function useBadges() {
  return useQuery<Badge[]>({
    queryKey: gamificationKeys.badges(),
    queryFn: () => getBackend().gamification.listBadges(),
  });
}

export type ModuleCompletion = {
  completed: number;
  total: number;
};

/**
 * A module counts as complete when every lesson in it is complete. This is
 * derived from the same content the learner sees, so the profile cannot drift
 * from the module screens.
 */
export function useCompletedModules() {
  return useQuery<ModuleCompletion>({
    queryKey: gamificationKeys.modules(),
    queryFn: async () => {
      const backend = getBackend();
      const paths = await backend.content.listPaths();
      const modules = (
        await Promise.all(paths.map((path) => backend.content.listModules(path.id)))
      ).flat();
      const lessons = await Promise.all(
        modules.map((module) => backend.content.listLessons(module.id)),
      );
      const completed = lessons.filter(
        (group) => group.length > 0 && group.every((lesson) => lesson.isCompleted),
      ).length;
      return { completed, total: modules.length };
    },
  });
}

export function useRequestAccountDeletion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => getBackend().auth.requestAccountDeletion(),
    onSuccess: async () => {
      await useAuthStore.getState().refreshProfile();
      queryClient.invalidateQueries({ queryKey: gamificationKeys.all });
    },
  });
}
