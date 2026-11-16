import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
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
    onSuccess: (result) => {
      if (!result.passed) return;
      queryClient.invalidateQueries({ queryKey: exerciseKeys.all });
      queryClient.invalidateQueries({ queryKey: learningKeys.all });
      queryClient.invalidateQueries({ queryKey: ['gamification'] });
      void useAuthStore.getState().refreshProfile();
    },
  });
}
