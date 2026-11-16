import type { LevelProgress } from '@/types';

export const XP_PER_LEVEL = 500;

/** Profile XP can never go below zero. Shared by both backends and SQL. */
export function floorXp(xp: number): number {
  return Number.isFinite(xp) ? Math.max(0, Math.round(xp)) : 0;
}

export function levelForXp(xp: number): number {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  return Math.floor(safeXp / XP_PER_LEVEL) + 1;
}

export function xpIntoLevel(xp: number): number {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  return safeXp % XP_PER_LEVEL;
}

export function xpToNextLevel(xp: number): number {
  return XP_PER_LEVEL - xpIntoLevel(xp);
}

/** Adds XP and returns the new total plus the recalculated level. */
export function applyXp(xp: number, amount: number): { xp: number; level: number } {
  const base = floorXp(xp);
  const delta = Number.isFinite(amount) ? amount : 0;
  const nextXp = floorXp(base + delta);
  return { xp: nextXp, level: levelForXp(nextXp) };
}

/** Captures the level before and after an XP change for level-up banners. */
export function levelProgress(previousXp: number, xp: number): LevelProgress {
  const previousLevel = levelForXp(previousXp);
  const level = levelForXp(xp);
  return { previousLevel, level, xp, leveledUp: level > previousLevel };
}

export function formatXp(xp: number): string {
  return Math.max(0, Math.round(xp)).toLocaleString('en-US');
}
