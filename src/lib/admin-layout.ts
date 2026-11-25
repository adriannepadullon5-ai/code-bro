/** Pure responsive rules for console content layout. */

export type AdminTableMode = 'cards' | 'table';

export function statGridColumns(width: number): number {
  if (width < 600) return 1;
  if (width < 1100) return 2;
  return 4;
}

export function adminTableMode(width: number): AdminTableMode {
  return width < 900 ? 'cards' : 'table';
}

/** The leaderboard podium stacks on phones and spreads into three columns on wider screens. */
export function leaderboardPodiumColumns(width: number): 1 | 3 {
  return width < 600 ? 1 : 3;
}
