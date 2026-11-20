import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useOfflineQuery } from '@/hooks/use-offline-query';
import { refreshProgressAfterMutation } from '@/hooks/use-progress';
import { getBackend } from '@/services/backend';
import { dismissWrite, enqueueWrite } from '@/lib/offline-queue';
import { challengeKeys } from '@/lib/query-keys';
import type { Challenge, ChallengeDetail, ChallengeHint, ChallengeResult } from '@/types';

export { challengeKeys };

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

export function useSubmitAnswer() {
  const queryClient = useQueryClient();

  return useMutation<
    ChallengeResult,
    Error,
    { challengeId: string; answer: string }
  >({
    mutationFn: ({ challengeId, answer }) =>
      getBackend().challenges.submitAnswer(challengeId, answer),
    onSuccess: (_result, variables) => {
      void dismissWrite(`challenge:${variables.challengeId}`);
      void refreshProgressAfterMutation(queryClient);
    },
    onError: async (_error, variables) => {
      // Offline: queue the solve; the backend ignores repeat solves.
      await enqueueWrite({
        id: `challenge:${variables.challengeId}`,
        kind: 'challenge',
        challengeId: variables.challengeId,
        answer: variables.answer,
      });
    },
  });
}

/** @deprecated Use `useSubmitAnswer`; kept for older callers. */
export function useSubmitFlag() {
  const queryClient = useQueryClient();

  return useMutation<
    ChallengeResult,
    Error,
    { challengeId: string; flag: string }
  >({
    mutationFn: ({ challengeId, flag }) =>
      getBackend().challenges.submitFlag(challengeId, flag),
    onSuccess: (_result, variables) => {
      void dismissWrite(`challenge:${variables.challengeId}`);
      void refreshProgressAfterMutation(queryClient);
    },
    onError: async (_error, variables) => {
      await enqueueWrite({
        id: `challenge:${variables.challengeId}`,
        kind: 'challenge',
        challengeId: variables.challengeId,
        answer: variables.flag,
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
    onSuccess: () => {
      void refreshProgressAfterMutation(queryClient);
    },
  });
}
