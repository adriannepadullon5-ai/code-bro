import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getBackend } from '@/services/backend';
import { refreshProgressAfterMutation } from '@/hooks/use-progress';
import { dismissWrite, enqueueWrite, isPermanentWriteFailure } from '@/lib/offline-queue';
import { exerciseKeys } from '@/lib/query-keys';
import type { Exercise, ExerciseResult } from '@/types';

export { exerciseKeys };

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
      void refreshProgressAfterMutation(queryClient);
    },
    onError: async (error, variables) => {
      if (isPermanentWriteFailure(error)) return;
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

export function useRevealExerciseHint() {
  return useMutation({
    mutationFn: (exerciseId: string) =>
      getBackend().exercises.revealExerciseHint(exerciseId),
  });
}

export function useRevealExerciseSolution() {
  return useMutation({
    mutationFn: (exerciseId: string) =>
      getBackend().exercises.revealExerciseSolution(exerciseId),
  });
}
