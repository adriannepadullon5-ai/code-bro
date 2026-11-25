import type { SeedExerciseValidator } from '@/data/seed';
import type { ExerciseKind, ExerciseResult } from '@/types';

/** The runner only judges the code; XP and level fields come from the backend. */
export type ExerciseCheck = Pick<
  ExerciseResult,
  'passed' | 'message' | 'output' | 'xpAwarded'
>;

/** Awarded once per exercise when the learner solves it without opening a hint. */
export const HINT_FREE_BONUS_XP = 20;

export type RunExerciseInput = {
  validator: SeedExerciseValidator;
  code: string;
  xpReward: number;
  kind?: ExerciseKind;
  solution?: string;
};

function normalize(value: string): string {
  return value.replace(/\r\n/g, '\n').trim().replace(/\s+/g, ' ').toLowerCase();
}

function failure(message: string, output?: string): ExerciseCheck {
  return { passed: false, message, output, xpAwarded: 0 };
}

/**
 * Safe exercise checker. It never executes user code — it only inspects the
 * submitted text for required/forbidden patterns or compares it with a static
 * answer key. The demo build stays safe on-device and the Supabase RPC mirrors
 * these checks in SQL.
 */
export function runExercise({
  validator,
  code,
  xpReward,
  kind = 'code',
  solution = '',
}: RunExerciseInput): ExerciseCheck {
  const value = code ?? '';

  if (validator.minLength && value.trim().length < validator.minLength) {
    return failure(
      'Your solution is too short. Keep the starter code and fill in the missing part.',
    );
  }

  const forbidden = (validator.forbidden ?? []).filter((pattern) => value.includes(pattern));
  if (forbidden.length > 0) {
    return failure('That approach is not allowed here. Re-read the prompt and keep the solution simple.');
  }

  const missing = (validator.required ?? []).filter((pattern) => !value.includes(pattern));
  if (missing.length > 0) {
    return failure('Your solution is missing a key part. Check the function name and the condition.');
  }

  // Fill-in-the-blank and arrange-code are graded by a static answer key. The
  // comparison is whitespace- and case-insensitive, but it never parses or
  // evaluates the text as a program.
  if (kind === 'fill-in-the-blank' || kind === 'arrange-code') {
    if (!solution || normalize(value) !== normalize(solution)) {
      return failure(
        kind === 'arrange-code'
          ? 'Not quite yet. Check the order of your lines and try again.'
          : 'Not quite yet. Check the missing word and try again.',
      );
    }
  }

  return {
    passed: true,
    message: validator.successMessage,
    output: 'Checks passed · no code was executed',
    xpAwarded: xpReward,
  };
}
