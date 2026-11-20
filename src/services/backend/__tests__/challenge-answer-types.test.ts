import { beforeEach, describe, expect, it } from '@jest/globals';

import { createDemoBackend, resetDemoBackend } from '@/services/backend/demo';
import type { Backend } from '@/services/backend/types';

async function freshBackend(suffix: string): Promise<Backend> {
  const backend = createDemoBackend();
  await backend.auth.signUp({
    displayName: 'Answer Tester',
    email: `${suffix}@example.com`,
    password: 'TestPassword123!',
  });
  return backend;
}

describe('challenge answer grading', () => {
  beforeEach(async () => {
    await resetDemoBackend();
  });

  it('grades multiple choice by option id, never by option text', async () => {
    const backend = await freshBackend('mc-grading');
    const detail = await backend.challenges.getChallenge('chal-pass-length');
    expect(detail?.answerType).toBe('multiple_choice');
    expect(detail?.options.map((option) => option.id)).toContain('opt-c');

    const byLabel = await backend.challenges.submitFlag(
      'chal-pass-length',
      'correct-horse-battery-staple',
    );
    expect(byLabel.correct).toBe(false);

    const wrongId = await backend.challenges.submitFlag('chal-pass-length', 'opt-a');
    expect(wrongId.correct).toBe(false);

    const right = await backend.challenges.submitFlag('chal-pass-length', 'opt-c');
    expect(right.correct).toBe(true);
    expect(right.xpAwarded).toBe(80);
  });

  it('grades true/false by option id, never by legacy yes/no text', async () => {
    const backend = await freshBackend('tf-grading');
    const detail = await backend.challenges.getChallenge('chal-web-padlock');
    expect(detail?.answerType).toBe('true_false');
    expect(detail?.options.map((option) => option.id)).toEqual(['tf-true', 'tf-false']);

    for (const legacy of ['no', 'False', 'nope']) {
      const result = await backend.challenges.submitFlag('chal-web-padlock', legacy);
      expect(result.correct).toBe(false);
    }

    const right = await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');
    expect(right.correct).toBe(true);
    expect(right.xpAwarded).toBe(90);
  });

  it('keeps typed identification answers and their accepted variants', async () => {
    const backend = await freshBackend('identification-grading');
    const detail = await backend.challenges.getChallenge('chal-net-hotspot');
    expect(detail?.answerType).toBe('identification');
    expect(detail?.options).toEqual([]);

    const right = await backend.challenges.submitFlag('chal-net-hotspot', '  PASSWORD ');
    expect(right.correct).toBe(true);
    expect(right.xpAwarded).toBe(110);
  });

  it('never returns the hidden correct option id from learner reads', async () => {
    const backend = await freshBackend('answer-secrecy');
    const list = await backend.challenges.listChallenges();
    const detail = await backend.challenges.getChallenge('chal-pass-length');
    const serialized = JSON.stringify({ list, detail });
    expect(serialized).not.toContain('correctOptionId');
    expect(serialized).not.toContain('correct_option_id');
    expect(serialized).not.toContain('flagHash');
    expect(serialized).not.toContain('acceptedFlagHashes');
  });
});
