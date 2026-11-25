import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { useNetworkState } from 'expo-network';
import { StyleSheet } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import LeaderboardScreen from '@/app/(tabs)/leaderboard';
import { useAmbientMotion } from '@/components/motion/use-ambient-motion';
import { useBadges, useLeaderboard } from '@/hooks/use-gamification';
import { useProgress } from '@/hooks/use-progress';
import { ThemeProvider, palettes } from '@/theme';
import type { Badge, Leaderboard, LeaderboardOverview } from '@/types';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    canGoBack: () => true,
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
  }),
  useIsFocused: () => true,
}));

jest.mock('@/hooks/use-hardware-back', () => ({ useHardwareBack: jest.fn() }));

jest.mock('@/hooks/use-gamification', () => ({
  useLeaderboard: jest.fn(),
  useBadges: jest.fn(),
}));

jest.mock('@/hooks/use-progress', () => ({ useProgress: jest.fn() }));

jest.mock('expo-network', () => ({
  useNetworkState: jest.fn(() => ({ isConnected: true })),
}));

jest.mock('@/components/motion/use-ambient-motion', () => ({
  useAmbientMotion: jest.fn(() => ({
    active: true,
    reduceMotion: false,
    staticFallback: false,
  })),
}));

jest.mock('lucide-react-native', () => ({
  ArrowDown: () => null,
  ArrowRight: () => null,
  ArrowUp: () => null,
  Check: () => null,
  CircleHelp: () => null,
  Crown: () => null,
  Lock: () => null,
  Medal: () => null,
  Menu: () => null,
  RefreshCw: () => null,
  ShieldCheck: () => null,
  Trophy: () => null,
  WifiOff: () => null,
  X: () => null,
}));

const mockLeaderboard = useLeaderboard as jest.MockedFunction<typeof useLeaderboard>;
const mockBadges = useBadges as jest.MockedFunction<typeof useBadges>;
const mockProgress = useProgress as jest.MockedFunction<typeof useProgress>;
const mockMotion = useAmbientMotion as jest.MockedFunction<typeof useAmbientMotion>;
const mockNetwork = useNetworkState as jest.MockedFunction<typeof useNetworkState>;

function overview(patch: Partial<LeaderboardOverview> = {}): LeaderboardOverview {
  return {
    period_start: '2026-11-18T00:00:00.000Z',
    period_end: '2026-11-24T00:00:00.000Z',
    participants: 3,
    me: {
      rank: 2,
      xp: 320,
      level: 1,
      xp_to_next: 180,
      rank_change: 1,
      visible: true,
    },
    entries: [
      {
        rank: 1,
        display_name: 'kianpanuayan',
        initials: 'KP',
        xp: 500,
        level: 2,
        rank_change: 0,
        is_current_user: false,
      },
      {
        rank: 2,
        display_name: 'adrianne',
        initials: 'A',
        xp: 320,
        level: 1,
        rank_change: 1,
        is_current_user: true,
      },
      {
        rank: 3,
        display_name: 'padullonadrianne',
        initials: 'PA',
        xp: 180,
        level: 1,
        rank_change: -1,
        is_current_user: false,
      },
    ],
    ...patch,
  };
}

function setData(data: LeaderboardOverview | null): void {
  const payload: Leaderboard = {
    scope: 'weekly',
    entries: (data?.entries ?? []).map((entry) => ({
      rank: entry.rank,
      displayName: entry.display_name,
      initials: entry.initials,
      xp: entry.xp,
      isCurrentUser: entry.is_current_user,
    })),
    currentUserRank: data?.me.rank ?? null,
    ...(data ? { overview: data } : {}),
  };
  mockLeaderboard.mockReturnValue({
    data: payload,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useLeaderboard>);
}

function setBadges(): void {
  const badges: Badge[] = Array.from({ length: 5 }, (_, index) => ({
    id: `badge-${index + 1}`,
    slug: `badge-${index + 1}`,
    title: `Badge ${index + 1}`,
    description: 'Description',
    icon: 'award',
    earnedAt: index < 2 ? '2026-11-20T00:00:00.000Z' : null,
  }));
  mockBadges.mockReturnValue({ data: badges } as unknown as ReturnType<typeof useBadges>);
  mockProgress.mockReturnValue({
    data: { badgesEarned: 2, badgesTotal: 5 },
  } as unknown as ReturnType<typeof useProgress>);
}

function render(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <LeaderboardScreen />
      </ThemeProvider>,
    );
  });
  return renderer;
}

function find(renderer: ReactTestRenderer, testID: string): ReactTestInstance {
  const node = renderer.root.findAllByProps({ testID })[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

function flattened(renderer: ReactTestRenderer): string {
  return JSON.stringify(renderer.toJSON() ?? null);
}

function styleOfPodiumGlow(renderer: ReactTestRenderer, rank: number): unknown {
  return StyleSheet.flatten(find(renderer, `leaderboard-podium-${rank}`).props.style)?.shadowOpacity;
}

function hostCount(renderer: ReactTestRenderer, testID: string): number {
  return renderer.root
    .findAllByProps({ testID })
    .filter((node) => typeof node.type === 'string').length;
}

describe('Leaderboard redesign', () => {
  beforeEach(() => {
    mockLeaderboard.mockReset();
    mockBadges.mockReset();
    mockProgress.mockReset();
    mockMotion.mockReset();
    mockMotion.mockReturnValue({ active: true, reduceMotion: false, staticFallback: false });
    mockNetwork.mockReset();
    mockNetwork.mockReturnValue({ isConnected: true } as ReturnType<typeof useNetworkState>);
    setData(overview());
    setBadges();
  });

  it('renders an icon-only help button with the required accessibility label', () => {
    const renderer = render();
    const help = renderer.root
      .findAllByProps({ testID: 'leaderboard-help' })
      .find((node) => typeof node.props.onPress === 'function');
    expect(help?.props.accessibilityLabel).toBe('How the leaderboard works');
    expect(flattened(renderer)).not.toContain('How it works');
  });

  it('renders the hero with rank, XP, arrow-and-text change and next-rank copy', () => {
    const json = flattened(render());
    expect(json).toContain('#2');
    expect(json).toContain('320');
    expect(json).toContain('180 XP to catch #1');
    expect(json).toContain('Up 1');
  });

  it.each([
    ['ISO timestamps', '2026-11-18T00:00:00.000Z', '2026-11-24T00:00:00.000Z'],
    ['date-only values', '2026-11-18', '2026-11-24'],
    ['Postgres timestamps', '2026-11-18 00:00:00+00', '2026-11-24 00:00:00+00'],
  ])('formats the global ranking period from %s without NaN', (_label, start, end) => {
    setData(overview({ period_start: start, period_end: end }));
    const json = flattened(render());
    expect(json).toContain('Global rankings · Nov 18–Nov 24');
    expect(json).not.toContain('NaN');
  });

  it('orders the podium 2nd, 1st, 3rd with rank-colour borders and heights', () => {
    setData(
      overview({
        me: { rank: 4, xp: 120, level: 1, xp_to_next: 60, rank_change: 0, visible: true },
        entries: overview().entries.map((entry) => ({ ...entry, is_current_user: false })),
      }),
    );
    const renderer = render();
    const json = flattened(renderer);
    expect(json.indexOf('leaderboard-podium-2')).toBeLessThan(
      json.indexOf('leaderboard-podium-1'),
    );
    expect(json.indexOf('leaderboard-podium-1')).toBeLessThan(
      json.indexOf('leaderboard-podium-3'),
    );

    const expected = [
      { rank: 1, color: '#FBBF24', height: 200, label: '1st' },
      { rank: 2, color: '#A8B8D8', height: 176, label: '2nd' },
      { rank: 3, color: '#E07A3F', height: 160, label: '3rd' },
    ];
    expected.forEach(({ rank, color, height, label }) => {
      const style = StyleSheet.flatten(find(renderer, `leaderboard-podium-${rank}`).props.style);
      expect(style?.backgroundColor).toBe(palettes.light.surface);
      expect(style?.borderColor).toBe(color);
      expect(style?.borderWidth).toBe(1);
      expect(style?.borderRadius).toBe(16);
      expect(style?.height).toBe(height);
      expect(json).toContain(label);
    });
    expect(styleOfPodiumGlow(renderer, 1)).toBe(0.3);
    expect(styleOfPodiumGlow(renderer, 2)).toBe(0.15);
    expect(styleOfPodiumGlow(renderer, 3)).toBe(0.15);
  });

  it('renders dashed empty slots when fewer than three users rank', () => {
    setData(
      overview({
        participants: 1,
        me: { rank: 1, xp: 500, level: 1, xp_to_next: null, rank_change: null, visible: true },
        entries: [overview().entries[0]!],
      }),
    );
    const renderer = render();
    const json = flattened(renderer);
    expect(find(renderer, 'leaderboard-podium-1')).toBeDefined();
    expect(find(renderer, 'leaderboard-podium-2')).toBeDefined();
    expect(find(renderer, 'leaderboard-podium-3')).toBeDefined();
    expect(styleOfPodiumGlow(renderer, 2)).toBeUndefined();
    expect(StyleSheet.flatten(find(renderer, 'leaderboard-podium-2').props.style)?.borderStyle).toBe(
      'dashed',
    );
    expect(json).toContain('—');
    expect(json).not.toContain('Waiting for challengers');
  });

  it('renders ranks 4+ as compact surface rows with a bottom fade', () => {
    setData(
      overview({
        entries: [
          ...overview().entries,
          { rank: 4, display_name: 'Fourth Learner', initials: 'F', xp: 120, level: 1, rank_change: 0, is_current_user: false },
        ],
      }),
    );
    const renderer = render();
    const row = find(renderer, 'leaderboard-row-4');
    const style = StyleSheet.flatten(row.props.style);
    const rank = StyleSheet.flatten(find(renderer, 'leaderboard-rank-4').props.style);
    const json = flattened(renderer);

    expect(hostCount(renderer, 'leaderboard-row-1')).toBe(0);
    expect(hostCount(renderer, 'leaderboard-row-2')).toBe(0);
    expect(hostCount(renderer, 'leaderboard-row-3')).toBe(0);
    expect(style?.backgroundColor).toBe(palettes.light.surface);
    expect(style?.borderColor).toBe(palettes.light.border);
    expect(style?.borderWidth).toBe(1);
    expect(style?.borderRadius).toBe(12);
    expect(style?.paddingHorizontal).toBe(16);
    expect(style?.marginBottom).toBe(8);
    expect(style?.height).toBe(56);
    expect(rank?.width).toBe(40);
    expect(json).toContain('4th');
    expect(find(renderer, 'leaderboard-list-fade')).toBeDefined();
  });

  it('highlights the current user on the podium with a YOU pill', () => {
    const renderer = render();
    const podium = find(renderer, 'leaderboard-podium-2');
    const style = StyleSheet.flatten(podium.props.style);
    const pill = find(renderer, 'leaderboard-you-pill-2');
    const pillStyle = StyleSheet.flatten(pill.props.style);

    expect(style?.borderColor).toBe(palettes.light.brandPrimary);
    expect(style?.shadowColor).toBe(palettes.light.brandPrimary);
    expect(style?.borderWidth).toBe(1);
    expect(pillStyle?.backgroundColor).toBe(palettes.light.brandPrimary);
    expect(pillStyle?.borderRadius).toBe(999);
    expect(JSON.stringify(find(renderer, 'leaderboard-podium-name-2').props.children)).toContain(
      '(you)',
    );
  });

  it('highlights the current user in place in the ranks 4+ list', () => {
    setData(
      overview({
        me: { rank: 4, xp: 120, level: 1, xp_to_next: 60, rank_change: 0, visible: true },
        entries: [
          ...overview().entries.map((entry) => ({ ...entry, is_current_user: false })),
          { rank: 4, display_name: 'adrianne', initials: 'A', xp: 120, level: 1, rank_change: 0, is_current_user: true },
        ],
      }),
    );
    const renderer = render();
    const row = find(renderer, 'leaderboard-row-4');
    const style = StyleSheet.flatten(row.props.style);
    const pill = find(renderer, 'leaderboard-you-pill-4');
    const pillStyle = StyleSheet.flatten(pill.props.style);

    expect(style?.borderColor).toBe(palettes.light.brandPrimary);
    expect(style?.shadowColor).toBe(palettes.light.brandPrimary);
    expect(pillStyle?.backgroundColor).toBe(palettes.light.brandPrimary);
    expect(JSON.stringify(find(renderer, 'leaderboard-row-name-4').props.children)).toContain(
      '(you)',
    );
  });

  it('announces rows with rank, name, you and XP', () => {
    setData(
      overview({
        entries: [
          ...overview().entries,
          { rank: 4, display_name: 'adrianne', initials: 'A', xp: 320, level: 1, rank_change: 0, is_current_user: true },
        ],
      }),
    );
    const row = find(render(), 'leaderboard-row-4');
    expect(row.props.accessibilityLabel).toBe('Rank 4, adrianne, you, 320 XP');
  });

  it('uses the required title scale and 44px pill tabs with an active blue tab', () => {
    const renderer = render();
    const title = StyleSheet.flatten(find(renderer, 'leaderboard-title').props.style);
    const tabs = find(renderer, 'leaderboard-segment');
    const weekly = StyleSheet.flatten(find(renderer, 'leaderboard-segment-weekly').props.style);
    const allTime = find(renderer, 'leaderboard-segment-all_time');
    const allTimeStyle = StyleSheet.flatten(allTime.props.style);

    expect(title?.fontSize).toBe(28);
    expect(title?.fontWeight).toBe('800');
    expect(title?.letterSpacing).toBeCloseTo(-0.56);
    expect(find(renderer, 'leaderboard-title').props.children).toBe('Grow stronger together');
    expect(tabs.props.accessibilityRole).toBe('radiogroup');
    expect(weekly?.minHeight).toBe(44);
    expect(weekly?.borderRadius).toBe(999);
    expect(weekly?.backgroundColor).toBe(palettes.light.brandPrimary);
    expect(allTimeStyle?.backgroundColor).toBe(palettes.light.surface);

    const press = allTime.findAll((node) => typeof node.props.onPress === 'function')[0];
    act(() => {
      (press?.props.onPress as () => void)();
    });
    expect(
      StyleSheet.flatten(find(renderer, 'leaderboard-segment-all_time').props.style)
        ?.backgroundColor,
    ).toBe(palettes.light.brandPrimary);
  });

  it('uses rounded achievement cards with a subtle earned glow', () => {
    const renderer = render();
    const earned = StyleSheet.flatten(find(renderer, 'leaderboard-achievement-1').props.style);
    const locked = StyleSheet.flatten(find(renderer, 'leaderboard-achievement-3').props.style);

    expect(earned?.borderRadius).toBe(16);
    expect(earned?.shadowColor).toBe(palettes.light.brandPrimary);
    expect(earned?.shadowOpacity).toBe(0.12);
    expect(locked?.shadowColor).not.toBe(palettes.light.brandPrimary);
  });

  it('matches the Profile achievements total', () => {
    expect(flattened(render())).toContain('2 of 5 earned');
  });

  it('keeps a twelve-user board scrollable and highlights a current user outside the top eight', () => {
    const entries = Array.from({ length: 12 }, (_, index) => ({
      rank: index + 1,
      display_name: `Learner ${index + 1}`,
      initials: `L${index + 1}`,
      xp: 1200 - index * 25,
      level: 1,
      rank_change: 0,
      is_current_user: index === 11,
    }));
    setData(
      overview({
        participants: 12,
        me: { rank: 12, xp: 925, level: 1, xp_to_next: 20, rank_change: 0, visible: true },
        entries,
      }),
    );
    const renderer = render();
    const json = flattened(renderer);

    expect(hostCount(renderer, 'leaderboard-podium-1')).toBe(1);
    expect(find(renderer, 'leaderboard-row-12')).toBeDefined();
    expect(json).toContain('Your position · #12');
    expect(JSON.stringify(find(renderer, 'leaderboard-row-name-12').props.children)).toContain(
      '(you)',
    );
  });

  it('ellipsizes a very long podium username without widening the card', () => {
    setData(
      overview({
        entries: [
          {
            ...overview().entries[0]!,
            display_name: 'An Extremely Long In Game Name That Should Never Break The Podium Layout',
          },
          ...overview().entries.slice(1),
        ],
      }),
    );
    const renderer = render();
    const name = find(renderer, 'leaderboard-podium-name-1');
    const card = StyleSheet.flatten(find(renderer, 'leaderboard-podium-1').props.style);

    expect(name.props.numberOfLines).toBe(1);
    expect(name.props.ellipsizeMode).toBe('tail');
    expect(StyleSheet.flatten(name.props.style)?.maxWidth).toBe('100%');
    expect(card?.flex).toBe(1);
    expect(card?.minWidth).toBe(0);
  });

  it('renders an empty week with the required copy', () => {
    setData(
      overview({
        participants: 0,
        me: { rank: null, xp: 0, level: 1, xp_to_next: null, rank_change: null, visible: true },
        entries: [],
      }),
    );
    expect(flattened(render())).toContain('Be the first to earn XP this week');
  });

  it('shows static podium cards and celebration copy when reduced motion is requested', () => {
    mockMotion.mockReturnValue({ active: false, reduceMotion: true, staticFallback: true });
    const renderer = render();
    const podium = StyleSheet.flatten(find(renderer, 'leaderboard-podium-2').props.style);

    expect(flattened(renderer)).toContain('You passed kianpanuayan!');
    expect(podium?.opacity).toBe(1);
    expect(podium?.transform).toEqual([{ translateY: 0 }]);
  });

  it('explains a hidden caller while still showing their own rank', () => {
    setData(
      overview({
        me: { rank: 4, xp: 120, level: 1, xp_to_next: 60, rank_change: 0, visible: false },
        entries: [overview().entries[0]!],
      }),
    );
    const json = flattened(render());
    expect(json).toContain('You are hidden from the leaderboard');
    expect(json).toContain('#4');
  });

  it('marks skipped ranks before an around-me window', () => {
    setData(
      overview({
        participants: 26,
        me: { rank: 26, xp: 120, level: 1, xp_to_next: 10, rank_change: 0, visible: true },
        entries: [
          ...overview().entries,
          { rank: 25, display_name: 'Nearby', initials: 'N', xp: 130, level: 1, rank_change: 0, is_current_user: false },
          { rank: 26, display_name: 'adrianne', initials: 'A', xp: 120, level: 1, rank_change: 0, is_current_user: true },
          { rank: 27, display_name: 'Tail', initials: 'T', xp: 110, level: 1, rank_change: 0, is_current_user: false },
        ],
      }),
    );
    const renderer = render();
    expect(find(renderer, 'leaderboard-gap-25')).toBeDefined();
    expect(flattened(renderer)).toContain('Ranks 4–24');
  });

  it('keeps cached rankings visible with an offline notice', () => {
    mockNetwork.mockReturnValue({ isConnected: false } as ReturnType<typeof useNetworkState>);
    const json = flattened(render());
    expect(json).toContain('Offline — showing your last saved rankings');
    expect(json).toContain('adrianne');
  });
});
