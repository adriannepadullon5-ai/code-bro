import type { SeedExerciseValidator } from '@/data/seed';
import type { ExerciseResult } from '@/types';

/** The runner only judges the code; XP and level fields come from the backend. */
export type ExerciseCheck = Pick<
  ExerciseResult,
  'passed' | 'message' | 'output' | 'xpAwarded'
>;

/**
 * Safe exercise checker. It never executes user code — it only inspects the
 * submitted text for required and forbidden patterns. The mock runner keeps the
 * demo build safe on-device; M5 can swap in a sandboxed server runner behind the
 * same service method.
 */
export function runExercise(
  validator: SeedExerciseValidator,
  code: string,
  xpReward: number,
): ExerciseCheck {
  const value = code ?? '';

  if (validator.minLength && value.trim().length < validator.minLength) {
    return {
      passed: false,
      message: 'Your solution looks too short. Keep the starter function and fill in the logic.',
      xpAwarded: 0,
    };
  }

  const forbidden = (validator.forbidden ?? []).filter((pattern) => value.includes(pattern));
  if (forbidden.length > 0) {
    return {
      passed: false,
      message: 'That approach is not allowed here. Re-read the prompt and keep the solution simple.',
      xpAwarded: 0,
    };
  }

  const missing = (validator.required ?? []).filter((pattern) => !value.includes(pattern));
  if (missing.length > 0) {
    return {
      passed: false,
      message: 'Your solution is missing a key part. Check the function name and the condition.',
      xpAwarded: 0,
    };
  }

  return {
    passed: true,
    message: validator.successMessage,
    output: 'Checks passed · no code was executed',
    xpAwarded: xpReward,
  };
}
