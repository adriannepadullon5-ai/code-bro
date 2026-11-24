import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { StyleSheet } from 'react-native';
import { act, create } from 'react-test-renderer';
import type {
  ReactTestInstance,
  ReactTestRenderer,
  ReactTestRendererJSON,
} from 'react-test-renderer';

import LeaderboardScreen from '@/app/(tabs)/leaderboard';
import { HelpGuide, LEADERBOARD_GUIDE } from '@/components/ui/help-guide';
import { useBadges, useLeaderboard } from '@/hooks/use-gamification';
import { useProgress } from '@/hooks/use-progress';
import { ThemeProvider, palettes } from '@/theme';
import type { Badge, Leaderboard, LeaderboardEntry } from '@/types';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    canGoBack: () => true,
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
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

jest.mock('@/hooks/use-progress', () => ({ useProgress: jest.fn() }));

jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: true }),
}));

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  Award: () => null,
  Check: () => null,
  CircleAlert: () => null,
  CircleHelp: () => null,
  Crosshair: () => null,
  Flame: () => null,
  Footprints: () => null,
  Info: () => null,
  Layers: () => null,
  Lock: () => null,
  Medal: () => null,
  MailCheck: () => null,
  ShieldCheck: () => null,
  Trophy: () => null,
  X: () => null,
}));

const mockUseLeaderboard = useLeaderboard as jest.MockedFunction<typeof useLeaderboard>;
const mockUseBadges = useBadges as jest.MockedFunction<typeof useBadges>;
const mockUseProgress = useProgress as jest.MockedFunction<typeof useProgress>;

function entry(
  rank: number,
  displayName: string,
  isCurrentUser = false,
  xp = 1000 - rank,
  initials = displayName.slice(0, 2).toUpperCase(),
): LeaderboardEntry {
  return { rank, displayName, initials, xp, isCurrentUser };
}

function setLeaderboard(entries: LeaderboardEntry[], scope: Leaderboard['scope'] = 'weekly'): void {
  const leaderboard: Leaderboard = {
    scope,
    entries,
    currentUserRank: entries.find((item) => item.isCurrentUser)?.rank ?? null,
  };

  mockUseLeaderboard.mockReturnValue({
    data: leaderboard,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useLeaderboard>);
}

function setBadges(badges: Badge[]): void {
  mockUseBadges.mockReturnValue({
    data: badges,
  } as unknown as ReturnType<typeof useBadges>);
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

function renderScreen(): string {
  return JSON.stringify(render().toJSON() ?? null);
}

function find(renderer: ReactTestRenderer, testID: string): ReactTestInstance {
  const node = renderer.root.findAllByProps({ testID })[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

function subtree(renderer: ReactTestRenderer, testID: string): ReactTestRendererJSON {
  const walk = (node: ReactTestRendererJSON | string | null): ReactTestRendererJSON | null => {
    if (!node || typeof node === 'string') return null;
    if (node.props?.testID === testID) return node;
    for (const child of node.children ?? []) {
      const found = walk(child as ReactTestRendererJSON | string);
      if (found) return found;
    }
    return null;
  };
  const found = walk(renderer.toJSON() as ReactTestRendererJSON | null);
  if (!found) throw new Error(`No rendered subtree with testID ${testID}`);
  return found;
}

function hostCount(renderer: ReactTestRenderer, testID: string): number {
  return renderer.root
    .findAllByProps({ testID })
    .filter((node) => typeof node.type === 'string').length;
}

function styleOf(node: ReactTestInstance): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
}

function badges(count: number): Badge[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `badge-${index + 1}`,
    slug: `badge-${index + 1}`,
    title: `Badge ${index + 1}`,
    description: `Description ${index + 1}`,
    icon: `badge-${index + 1}`,
    earnedAt: index < 2 ? '2026-11-20T00:00:00.000Z' : null,
  }));
}

describe('LeaderboardScreen', () => {
  beforeEach(() => {
    mockUseLeaderboard.mockReset();
    mockUseBadges.mockReset();
    mockUseProgress.mockReset();
    mockUseProgress.mockReturnValue({ data: undefined } as unknown as ReturnType<typeof useProgress>);
    setBadges([]);
  });

  it('shows the empty state when there are no rankings', () => {
    setLeaderboard([]);
    const json = renderScreen();
    expect(json).toContain('No rankings yet');
    expect(json).toContain('Complete a lesson or challenge to appear on the leaderboard.');
  });

  it('offers a lesson action from the empty state', () => {
    setLeaderboard([]);
    expect(renderScreen()).toContain('Explore lessons');
  });

  it('pins the current user below the top eight when they rank outside it', () => {
    const others = Array.from({ length: 8 }, (_, index) =>
      entry(index + 1, `Learner ${index + 1}`),
    );
    setLeaderboard([...others, entry(9, 'Pinned Learner', true)]);

    const json = renderScreen();
    expect(json).toContain('Your position · #9');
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

  it('opens a real ranking explainer from the header', () => {
    setLeaderboard([entry(1, 'Learner 1')]);
    const renderer = render();
    const guide = renderer.root.findByType(HelpGuide);
    const trigger = renderer.root
      .findAllByProps({ testID: 'leaderboard-help' })
      .find((node) => typeof node.props.onPress === 'function');
    expect(trigger).toBeDefined();

    expect(guide.props.title).toBe('How rankings work');
    expect(guide.props.steps).toBe(LEADERBOARD_GUIDE);
    expect(JSON.stringify(LEADERBOARD_GUIDE)).toContain('last seven days');
    expect(trigger?.props.accessibilityLabel).toBe('How the leaderboard works');
    expect(() => {
      act(() => {
        (trigger?.props.onPress as () => void)();
      });
    }).not.toThrow();
  });

  it('uses real XP and ordinal ranks instead of fabricated tier labels', () => {
    setLeaderboard([
      entry(1, 'Top Learner', false, 1250),
      entry(4, 'Fourth Learner', false, 900),
    ]);
    const renderer = render();
    const json = JSON.stringify(renderer.toJSON());

    expect(json).toContain('1,250 XP');
    expect(json).toContain('4th');
    expect(json).not.toContain('Champion');
    expect(json).not.toContain('Contender');
    expect(find(renderer, 'leaderboard-podium-1')).toBeDefined();
    expect(hostCount(renderer, 'leaderboard-row-1')).toBe(0);
  });

  it('uses distinct rank accents on the podium and ordinal labels in the list', () => {
    setLeaderboard([
      entry(1, 'First'),
      entry(2, 'Second'),
      entry(3, 'Third'),
      entry(4, 'Fourth'),
    ]);
    const renderer = render();
    const expected = [
      { rank: 1, color: '#FBBF24' },
      { rank: 2, color: '#A8B8D8' },
      { rank: 3, color: '#E07A3F' },
    ];

    expected.forEach(({ rank, color }) => {
      expect(styleOf(find(renderer, `leaderboard-podium-${rank}`)).borderColor).toBe(color);
    });
    expect(find(renderer, 'leaderboard-rank-label-4').props.children).toBe('4th');
  });

  it('uses one clipped card with compact rows and a current-user accent bar', () => {
    setLeaderboard([entry(1, 'Top Learner'), entry(4, 'Current Learner', true)]);
    const renderer = render();
    const card = find(renderer, 'leaderboard-list');
    const accent = find(renderer, 'leaderboard-row-accent-4');
    const accentStyle = styleOf(accent);

    expect(styleOf(card).overflow).toBe('hidden');
    expect(hostCount(renderer, 'leaderboard-divider-4')).toBe(0);
    expect(accentStyle.borderLeftWidth).toBe(2);
    expect(accentStyle.borderLeftColor).toBe(palettes.light.brandPrimary);
    expect(accentStyle.borderTopLeftRadius).toBe(12);
    expect(accentStyle.borderBottomLeftRadius).toBe(12);
    expect(styleOf(find(renderer, 'leaderboard-row-4')).backgroundColor).toBe(
      palettes.light.brandPrimarySoft,
    );
  });

  it('counts achievements from the full badge list and links to Profile', () => {
    setLeaderboard([entry(1, 'Learner')]);
    setBadges(badges(6));
    const renderer = render();
    const json = JSON.stringify(renderer.toJSON());

    expect(json).toContain('2 of 6 earned');
    expect(json).toContain('Showing 3 of 6');
    expect(json).toContain('View all');
    expect(find(renderer, 'leaderboard-badges-view-all').props.accessibilityRole).toBe('button');
    expect(find(renderer, 'leaderboard-achievement-3')).toBeDefined();
    expect(hostCount(renderer, 'leaderboard-achievement-4')).toBe(0);
  });

  it('truncates long names and keeps XP in tabular figures at full contrast', () => {
    setLeaderboard([
      entry(1, 'Podium Learner'),
      entry(4, 'A Very Long Learner Name Who Loves Cybersecurity'),
    ]);
    const renderer = render();
    const name = find(renderer, 'leaderboard-row-name-4');
    const row = styleOf(find(renderer, 'leaderboard-row-4'));

    expect(name.props.numberOfLines).toBe(1);
    expect(name.props.ellipsizeMode).toBe('tail');
    expect(row.height).toBe(56);
    expect(row.paddingHorizontal).toBe(16);
    expect(styleOf(find(renderer, 'leaderboard-xp-value-4')).fontVariant).toEqual([
      'tabular-nums',
    ]);
    expect(styleOf(find(renderer, 'leaderboard-xp-value-4')).color).toBe(
      palettes.light.textPrimary,
    );
    expect(find(renderer, 'leaderboard-xp-unit-4').props.color).toBe('textSecondary');
  });

  it('keeps duplicate display names distinct through initials without leaking identifiers', () => {
    setLeaderboard([
      entry(1, 'Same Name', false, 900, 'AA'),
      entry(2, 'Same Name', false, 800, 'BB'),
    ]);
    const renderer = render();
    const json = JSON.stringify(renderer.toJSON());

    expect(JSON.stringify(subtree(renderer, 'leaderboard-avatar-1'))).toContain('AA');
    expect(JSON.stringify(subtree(renderer, 'leaderboard-avatar-2'))).toContain('BB');
    expect(json).not.toContain('@same');
    expect(json).not.toContain('@Same');
    expect(json).not.toMatch(/\b[A-F0-9]{8}-[A-F0-9]{4}-/i);
  });

  it('reports a zero-XP week while still showing ranked rows', () => {
    setLeaderboard([entry(1, 'First', false, 0), entry(2, 'Second', false, 0)]);
    expect(renderScreen()).toContain('No XP earned yet this week');
  });
});
