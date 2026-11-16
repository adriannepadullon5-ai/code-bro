import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import { dismissWrite, enqueueWrite } from '@/lib/offline-queue';
import type { Exercise, ExerciseResult } from '@/types';

import { learningKeys } from './use-learning';

export const exerciseKeys = {
  all: ['exercise'] as const,
  detail: (exerciseId: string) => [...exerciseKeys.all, 'detail', exerciseId] as const,
};

export function useExercise(exerciseId: string) {
  return useQuery<Exercise | null>({
    queryKey: exerciseKeys.detail(exerciseId),
    queryFn: () => getBackend().exercises.getExercise(exerciseId),
    enabled: Boolean(exerciseId),
  });
}

export function useSubmitExercise() {
  const queryClient = useQueryClient();

  return useMutation<
    ExerciseResult,
    Error,
    { exerciseId: string; code: string; hintsUsed: number }
  >({
    mutationFn: ({ exerciseId, code, hintsUsed }) =>
      getBackend().exercises.submitExercise(exerciseId, code, hintsUsed),
    onSuccess: (result, variables) => {
      if (!result.passed) return;
      void dismissWrite(`exercise:${variables.exerciseId}`);
      queryClient.invalidateQueries({ queryKey: exerciseKeys.all });
      queryClient.invalidateQueries({ queryKey: learningKeys.all });
      queryClient.invalidateQueries({ queryKey: ['gamification'] });
      void useAuthStore.getState().refreshProfile();
    },
    onError: async (_error, variables) => {
      // Offline: queue the submission; the backend keeps repeat passes at zero XP.
      await enqueueWrite({
        id: `exercise:${variables.exerciseId}`,
        kind: 'exercise',
        exerciseId: variables.exerciseId,
        code: variables.code,
        hintsUsed: variables.hintsUsed,
      });
    },
  });
}
