import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useOfflineQuery } from '@/hooks/use-offline-query';
import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import { dismissWrite, enqueueWrite } from '@/lib/offline-queue';
import type { Challenge, ChallengeDetail, ChallengeHint, ChallengeResult } from '@/types';

export const challengeKeys = {
  all: ['challenges'] as const,
  list: () => [...challengeKeys.all, 'list'] as const,
  detail: (challengeId: string) => [...challengeKeys.all, 'detail', challengeId] as const,
};

export function useChallenges() {
  return useOfflineQuery<Challenge[]>({
    cacheKey: 'challenges',
    queryKey: challengeKeys.list(),
    queryFn: () => getBackend().challenges.listChallenges(),
  });
}

export function useChallenge(challengeId: string) {
  return useOfflineQuery<ChallengeDetail | null>({
    cacheKey: `challenge:${challengeId}`,
    queryKey: challengeKeys.detail(challengeId),
    queryFn: () => getBackend().challenges.getChallenge(challengeId),
    enabled: Boolean(challengeId),
  });
}

export function useSubmitFlag() {
  const queryClient = useQueryClient();

  return useMutation<
    ChallengeResult,
    Error,
    { challengeId: string; flag: string }
  >({
    mutationFn: ({ challengeId, flag }) =>
      getBackend().challenges.submitFlag(challengeId, flag),
    onSuccess: (result, variables) => {
      void dismissWrite(`challenge:${variables.challengeId}`);
      queryClient.invalidateQueries({ queryKey: challengeKeys.all });
      if (result.correct) {
        queryClient.invalidateQueries({ queryKey: ['gamification'] });
      }
      if (result.xpAwarded > 0) {
        void useAuthStore.getState().refreshProfile();
      }
    },
    onError: async (_error, variables) => {
      // Offline: queue the solve; the backend ignores repeat solves.
      await enqueueWrite({
        id: `challenge:${variables.challengeId}`,
        kind: 'challenge',
        challengeId: variables.challengeId,
        flag: variables.flag,
      });
    },
  });
}

export function useRevealHint() {
  const queryClient = useQueryClient();

  return useMutation<
    { hint: ChallengeHint; pointsSpent: number },
    Error,
    { challengeId: string; hintId: string }
  >({
    mutationFn: ({ challengeId, hintId }) =>
      getBackend().challenges.revealHint(challengeId, hintId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: challengeKeys.all });
      if (result.pointsSpent > 0) {
        void useAuthStore.getState().refreshProfile();
      }
    },
  });
}
