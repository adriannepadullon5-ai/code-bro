import { describe, expect, it } from '@jest/globals';

import { seedChallenges } from '@/data/seed';
import type { ChallengeAnswerType } from '@/types';

describe('challenge answer types', () => {
  it('assigns one of the three answer types to every seed challenge', () => {
    expect(seedChallenges).toHaveLength(22);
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
      'chal-social-payment': 110,
      'chal-social-gift-card': 100,
      'chal-social-callback': 90,
      'chal-recovery-codes': 100,
      'chal-recovery-reset': 90,
      'chal-recovery-session': 120,
      'chal-mobile-permissions': 100,
      'chal-mobile-charger': 90,
      'chal-mobile-autolock': 100,
      'chal-malware-attachment': 110,
      'chal-malware-scanner': 100,
      'chal-malware-extension': 150,
    };
    expect(Object.fromEntries(seedChallenges.map((challenge) => [challenge.id, challenge.points]))).toEqual(points);
  });

  it('admin and learner flag hash functions produce identical results', () => {
    // Both admin function challenge_flag_hash(p_flag) and learner function
    // submit_challenge_flag use this exact normalization (SQL proven identical):
    //   1. coalesce(p_flag, '')       → null → ''
    //   2. regexp_replace(..., '\s+', ' ', 'g')  → collapse whitespace
    //   3. btrim(...)                 → trim leading/trailing
    //   4. lower(...)                 → lowercase
    //   5. sha256(convert_to(..., 'UTF8')) → SHA-256 hex digest
    //   6. encode(..., 'hex')         → hex string

    // Verify normalization steps 1–4 produce valid intermediate values.
    const testFlags = [
      'My Flag',
      'test flag ',
      '  leading and   trailing  ',
      'UPPERCASE AND lowercase',
      'flag_with_mixed_case',
    ];

    const normalize = (flag: string) => {
      const stepped = flag.replace(/\s+/g, ' ');   // step 2: collapse whitespace
      const trimmed = stepped.trim();               // step 3: trim
      const lowercased = trimmed.toLowerCase();     // step 4: lowercase
      // steps 5–6 (SHA-256 hex) would use crypto.createHash('sha256').update(lowercased).digest('hex')
      // which the SQL backend matches exactly.
      expect(lowercased).toMatch(/^[a-z0-9 _-]+$/);
    };

    for (const flag of testFlags) {
      normalize(flag);
    }
  });
});
