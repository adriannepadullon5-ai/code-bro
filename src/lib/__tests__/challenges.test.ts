import { describe, expect, it } from '@jest/globals';

import {
  CHALLENGE_CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  challengeStats,
  featuredChallenge,
  nextUnsolvedChallenge,
} from '@/lib/challenges';
import type { Challenge, ChallengeCategory, Difficulty } from '@/types';

function makeChallenge(overrides: Partial<Challenge>): Challenge {
  return {
    id: 'chal-web-padlock',
    slug: 'padlock-or-trap',
    title: 'Padlock or trap',
    category: 'web',
    difficulty: 'beginner',
    answerType: 'true_false',
    options: [],
    points: 90,
    prompt: 'Does a padlock prove the site is legitimate?',
    estimatedMinutes: 2,
    isSolved: false,
    hints: [],
    ...overrides,
  };
}

describe('challenge helpers', () => {
  it('labels every category and difficulty', () => {
    const categories: ChallengeCategory[] = [
      'phishing',
      'passwords',
      'web',
      'network',
      'forensics',
      'social',
    ];
    for (const category of categories) {
      expect(CHALLENGE_CATEGORY_LABELS[category]).toBeTruthy();
    }

    const difficulties: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
    for (const difficulty of difficulties) {
      expect(DIFFICULTY_LABELS[difficulty]).toBeTruthy();
    }
  });

  it('counts solved challenges and keeps the ratio safe for an empty list', () => {
    expect(challengeStats([])).toEqual({ solved: 0, total: 0, ratio: 0 });

    const stats = challengeStats([
      makeChallenge({ id: 'a', isSolved: true }),
      makeChallenge({ id: 'b', isSolved: false }),
      makeChallenge({ id: 'c', isSolved: true }),
      makeChallenge({ id: 'd', isSolved: false }),
    ]);
    expect(stats).toEqual({ solved: 2, total: 4, ratio: 0.5 });
  });

  it('features the first unsolved challenge and never features a solved one', () => {
    const first = makeChallenge({ id: 'first', isSolved: true });
    const second = makeChallenge({ id: 'second', isSolved: false });
    const third = makeChallenge({ id: 'third', isSolved: false });

    expect(featuredChallenge([first, second, third])?.id).toBe('second');
    expect(featuredChallenge([first])).toBeNull();
    expect(featuredChallenge([])).toBeNull();
  });

  it('suggests the next unsolved challenge, skipping the current one', () => {
    const current = makeChallenge({ id: 'current' });
    const solved = makeChallenge({ id: 'solved', isSolved: true });
    const next = makeChallenge({ id: 'next' });

    expect(nextUnsolvedChallenge([current, solved, next], current.id)?.id).toBe('next');
    expect(nextUnsolvedChallenge([current, solved], current.id)).toBeNull();
  });
});
