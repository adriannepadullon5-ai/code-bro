import {
  XP_PER_LEVEL,
  applyXp,
  floorXp,
  formatXp,
  levelForXp,
  levelProgress,
  xpIntoLevel,
  xpToNextLevel,
} from '@/lib/xp';

describe('xp and levels', () => {
  it('maps xp to levels at 500 xp per level', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(499)).toBe(1);
    expect(levelForXp(500)).toBe(2);
    expect(levelForXp(1250)).toBe(3);
  });

  it('reports progress inside the current level', () => {
    expect(xpIntoLevel(1250)).toBe(250);
    expect(xpToNextLevel(1250)).toBe(250);
    expect(xpToNextLevel(1000)).toBe(XP_PER_LEVEL);
  });

  it('awards xp and recalculates the level', () => {
    expect(applyXp(490, 10)).toEqual({ xp: 500, level: 2 });
    expect(applyXp(0, 40)).toEqual({ xp: 40, level: 1 });
  });

  it('never goes below zero or NaN', () => {
    expect(applyXp(10, -50)).toEqual({ xp: 0, level: 1 });
    expect(levelForXp(Number.NaN)).toBe(1);
    expect(applyXp(Number.NaN, 10)).toEqual({ xp: 10, level: 1 });
  });

  it('agrees with the SQL level_for_xp mirror at the shared boundaries', () => {
    // These boundaries mirror public.level_for_xp() in supabase/schema.sql,
    // which floors at 500 XP per level: 0/499 -> level 1, 500/999 -> level 2,
    // 1000/1250 -> level 3, 1500 -> level 4.
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(499)).toBe(1);
    expect(levelForXp(500)).toBe(2);
    expect(levelForXp(999)).toBe(2);
    expect(levelForXp(1000)).toBe(3);
    expect(levelForXp(1250)).toBe(3);
    expect(levelForXp(1500)).toBe(4);
  });

  it('floors XP at zero for every caller', () => {
    expect(floorXp(-10)).toBe(0);
    expect(floorXp(12.6)).toBe(13);
    expect(floorXp(Number.NaN)).toBe(0);
  });

  it('reports level transitions with the previous level captured first', () => {
    expect(levelProgress(490, 510)).toEqual({
      previousLevel: 1,
      level: 2,
      xp: 510,
      leveledUp: true,
    });
    expect(levelProgress(510, 520)).toEqual({
      previousLevel: 2,
      level: 2,
      xp: 520,
      leveledUp: false,
    });
    expect(levelProgress(1000, 1499).leveledUp).toBe(false);
    expect(levelProgress(1000, 1500).leveledUp).toBe(true);
  });

  it('formats xp with thousands separators', () => {
    expect(formatXp(1250)).toBe('1,250');
  });
});
