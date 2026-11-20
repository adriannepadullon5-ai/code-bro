import type { ChallengeAnswerType } from '@/types';

/**
 * Learner-facing copy for each answer type. Only identification answers show a
 * TextInput; choice answers render selectable option buttons instead.
 */
export const CHALLENGE_ANSWER_COPY: Record<
  ChallengeAnswerType,
  { title: string; hint: string; submitLabel: string }
> = {
  multiple_choice: {
    title: 'Choose one option',
    hint: 'Select the option that matches the evidence.',
    submitLabel: 'Submit answer',
  },
  true_false: {
    title: 'True or false?',
    hint: 'Choose the answer that matches the evidence.',
    submitLabel: 'Submit answer',
  },
  identification: {
    title: 'Your answer',
    hint: 'Type the exact answer you found.',
    submitLabel: 'Submit answer',
  },
};

export function challengeAnswerCopy(type: ChallengeAnswerType | undefined) {
  return CHALLENGE_ANSWER_COPY[type ?? 'identification'];
}

/** Option ids are opaque presentation keys; only surrounding whitespace is ignored. */
export function normalizeOptionId(value: string): string {
  return value.trim();
}
