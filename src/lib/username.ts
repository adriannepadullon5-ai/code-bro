import type { Profile } from '@/types';

/** Same rule as the `set_nickname` RPC: safe, unambiguous player names only. */
export const USERNAME_PATTERN = /^[A-Za-z0-9_-]{3,20}$/;
export const USERNAME_HINT = '3–20 letters, numbers, _ or -';

export function isValidUsername(value: string): boolean {
  return USERNAME_PATTERN.test(value.trim());
}

/** The stored field is `nickname`; learners see it as their username. */
export function playerName(
  profile: Pick<Profile, 'displayName' | 'nickname'> | null | undefined,
  fallback: string,
): string {
  return profile?.nickname?.trim() || profile?.displayName.trim() || fallback;
}
