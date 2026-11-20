import { describe, expect, it } from '@jest/globals';

import { seedChallenges } from '@/data/seed';
import type { ChallengeAnswerType } from '@/types';

describe('challenge answer types', () => {
  it('assigns one of the three answer types to every seed challenge', () => {
    expect(seedChallenges).toHaveLength(10);
    expect(seedChallenges.every((challenge) => challenge.answerType)).toBe(true);
    const allowed: ChallengeAnswerType[] = [
      'multiple_choice',
      'true_false',
      'identification',
    ];
    expect(seedChallenges.every((challenge) => allowed.includes(challenge.answerType))).toBe(true);
  });

  it('uses all three answer types', () => {
    const types = seedChallenges.map((challenge) => challenge.answerType);
    expect(types).toContain('multiple_choice');
    expect(types).toContain('true_false');
    expect(types).toContain('identification');
  });

  it('publishes choice options without a correct marker', () => {
    const choices = seedChallenges.filter(
      (challenge) => challenge.answerType !== 'identification',
    );
    expect(choices.length).toBeGreaterThanOrEqual(6);
    for (const challenge of choices) {
      expect(challenge.options.length).toBeGreaterThanOrEqual(2);
      const ids = challenge.options.map((option) => option.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(challenge.options.every((option) => option.label.trim().length > 0)).toBe(true);
      for (const option of challenge.options) {
        expect(Object.keys(option).sort()).toEqual(['id', 'label']);
      }
    }
  });

  it('keeps typed answers free of options', () => {
    const typed = seedChallenges.filter(
      (challenge) => challenge.answerType === 'identification',
    );
    expect(typed.length).toBeGreaterThanOrEqual(3);
    expect(typed.every((challenge) => challenge.options.length === 0)).toBe(true);
  });

  it('keeps every seed challenge points value unchanged', () => {
    const points: Record<string, number> = {
      'chal-phish-invoice': 100,
      'chal-phish-lookalike': 120,
      'chal-pass-reuse': 100,
      'chal-pass-length': 80,
      'chal-web-url': 100,
      'chal-web-padlock': 90,
      'chal-net-hotspot': 110,
      'chal-net-dns': 130,
      'chal-forensics-header': 140,
      'chal-social-otp': 120,
    };
    expect(Object.fromEntries(seedChallenges.map((challenge) => [challenge.id, challenge.points]))).toEqual(points);
  });
});
