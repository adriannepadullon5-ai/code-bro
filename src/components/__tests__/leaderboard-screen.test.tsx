import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import LeaderboardScreen from '@/app/(tabs)/leaderboard';
import { useBadges, useLeaderboard } from '@/hooks/use-gamification';
import { ThemeProvider } from '@/theme';
import type { Leaderboard, LeaderboardEntry } from '@/types';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    canGoBack: () => true,
    back: jest.fn(),
    replace: jest.fn(),
  }),
  useIsFocused: () => true,
}));

jest.mock('@/hooks/use-hardware-back', () => ({
  useHardwareBack: jest.fn(),
}));

jest.mock('@/hooks/use-gamification', () => ({
  useLeaderboard: jest.fn(),
  useBadges: jest.fn(),
}));

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  Award: () => null,
  Check: () => null,
  CircleAlert: () => null,
  Crosshair: () => null,
  Flame: () => null,
  Footprints: () => null,
  Info: () => null,
  Layers: () => null,
  MailCheck: () => null,
  ShieldCheck: () => null,
  Trophy: () => null,
}));

const mockUseLeaderboard = useLeaderboard as jest.MockedFunction<typeof useLeaderboard>;
const mockUseBadges = useBadges as jest.MockedFunction<typeof useBadges>;

function entry(rank: number, displayName: string, isCurrentUser = false): LeaderboardEntry {
  return {
    rank,
    displayName,
    initials: displayName.slice(0, 2).toUpperCase(),
    xp: 1000 - rank,
    isCurrentUser,
  };
}

function setLeaderboard(entries: LeaderboardEntry[]): void {
  const leaderboard: Leaderboard = {
    scope: 'weekly',
    entries,
    currentUserRank: entries.find((item) => item.isCurrentUser)?.rank ?? null,
  };

  mockUseLeaderboard.mockReturnValue({
    data: leaderboard,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useLeaderboard>);
  mockUseBadges.mockReturnValue({
    data: [],
  } as unknown as ReturnType<typeof useBadges>);
}

function renderScreen(): string {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <LeaderboardScreen />
      </ThemeProvider>,
    );
  });
  return JSON.stringify(renderer.toJSON() ?? null);
}

describe('LeaderboardScreen', () => {
  beforeEach(() => {
    mockUseLeaderboard.mockReset();
    mockUseBadges.mockReset();
  });

  it('shows the empty state when there are no rankings', () => {
    setLeaderboard([]);
    const json = renderScreen();
    expect(json).toContain('No rankings yet');
    expect(json).toContain('Complete a lesson or challenge to appear on the leaderboard.');
  });

  it('pins the current user below the top eight when they rank outside it', () => {
    const others = Array.from({ length: 8 }, (_, index) =>
      entry(index + 1, `Learner ${index + 1}`),
    );
    setLeaderboard([...others, entry(9, 'Pinned Learner', true)]);

    const json = renderScreen();
    expect(json).toContain('Your position');
    expect(json).toContain('Pinned Learner');
    expect(json).toContain('Rank 9, Pinned Learner');
  });

  it('does not repeat the current user when they are already in the top eight', () => {
    const entries = [
      entry(1, 'Learner 1'),
      entry(2, 'Current Learner', true),
      ...Array.from({ length: 6 }, (_, index) => entry(index + 3, `Learner ${index + 3}`)),
    ];
    setLeaderboard(entries);

    const json = renderScreen();
    expect(json).not.toContain('Your position');
    expect(json).toContain('Current Learner');
  });
});
