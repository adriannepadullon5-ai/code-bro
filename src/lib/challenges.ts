import type { Challenge, ChallengeCategory, Difficulty } from '@/types';

export const CHALLENGE_CATEGORY_LABELS: Record<ChallengeCategory, string> = {
  phishing: 'Phishing',
  passwords: 'Passwords',
  web: 'Web safety',
  network: 'Network',
  forensics: 'Forensics',
  social: 'Social engineering',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export type ChallengeStats = {
  solved: number;
  total: number;
  ratio: number;
};

export function challengeStats(challenges: Challenge[]): ChallengeStats {
  const total = challenges.length;
  const solved = challenges.filter((challenge) => challenge.isSolved).length;
  return { solved, total, ratio: total === 0 ? 0 : solved / total };
}

/** The first unsolved challenge; never feature one that is already completed. */
export function featuredChallenge(challenges: Challenge[]): Challenge | null {
  return challenges.find((challenge) => !challenge.isSolved) ?? null;
}

export function nextUnsolvedChallenge(
  challenges: Challenge[],
  currentId: string,
): Challenge | null {
  return (
    challenges.find((challenge) => challenge.id !== currentId && !challenge.isSolved) ?? null
  );
}
