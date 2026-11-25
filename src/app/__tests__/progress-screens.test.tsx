import fs from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer, ReactTestRendererNode } from 'react-test-renderer';

import ChallengeScreen from '@/app/challenge/[challengeId]';
import ChallengesScreen from '@/app/(tabs)/challenges';
import HomeScreen from '@/app/(tabs)/home';
import ProfileScreen from '@/app/(tabs)/profile';
import StreakScreen from '@/app/(tabs)/streak';
import { useProgress } from '@/hooks/use-progress';
import { useChallenge, useChallenges } from '@/hooks/use-challenges';
import { buildStreakWeek } from '@/lib/streak';
import { ThemeProvider } from '@/theme';
import type { Challenge, ChallengeDetail, ProgressSnapshot } from '@/types';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    canGoBack: () => true,
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
  }),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ challengeId: 'chal-web-padlock' }),
}));

jest.mock('@/hooks/use-hardware-back', () => ({ useHardwareBack: jest.fn() }));

jest.mock('lucide-react-native', () =>
  new Proxy(
    {},
    {
      get: (_target, name) => {
        if (name === '__esModule') return false;
        return () => null;
      },
    },
  ),
);

jest.mock('@/components/motion/count-up', () => {
  const ReactModule = jest.requireActual<typeof import('react')>('react');
  const { Text: RNText } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    CountUpNumber: ({ value }: { value: number }) =>
      ReactModule.createElement(RNText, null, String(value)),
  };
});

jest.mock('@/store/auth-store', () => ({
  useProfile: () => null,
  useAuthStore: Object.assign(jest.fn(), {
    getState: () => ({ refreshProfile: jest.fn() }),
  }),
}));

jest.mock('@/hooks/use-progress', () => ({ useProgress: jest.fn() }));
jest.mock('@/hooks/use-challenges', () => ({
  useChallenge: jest.fn(),
  useChallenges: jest.fn(),
  useSubmitAnswer: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useSubmitFlag: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useRevealHint: () => ({ mutate: jest.fn(), isPending: false }),
}));
jest.mock('@/hooks/use-gamification', () => ({
  useBadges: () => ({ data: [], isPending: false, isError: false }),
  useCompletedModules: () => ({ data: { completed: 1, total: 4 } }),
  useStreak: () => ({ data: null, isPending: true, isError: false }),
}));

const mockUseProgress = useProgress as jest.MockedFunction<typeof useProgress>;
const mockUseChallenge = useChallenge as jest.MockedFunction<typeof useChallenge>;
const mockUseChallenges = useChallenges as jest.MockedFunction<typeof useChallenges>;

function challenge(id: string, isSolved: boolean): Challenge {
  return {
    id,
    slug: id,
    title: `Challenge ${id}`,
    category: 'web',
    difficulty: 'beginner',
    answerType: 'identification',
    options: [],
    points: 100,
    prompt: 'Inspect the message.',
    estimatedMinutes: 3,
    isSolved,
    hints: [],
  };
}

function snapshot(): ProgressSnapshot {
  const challenges = [
    challenge('chal-web-padlock', true),
    ...Array.from({ length: 9 }, (_, index) => challenge(`chal-${index}`, false)),
  ];
  return {
    profile: {
      id: 'u1',
      email: 'learner@example.com',
      displayName: 'Maya Chen',
      initials: 'MC',
      skillLevel: 'beginner',
      interests: ['Phishing & scams'],
      xp: 240,
      level: 1,
      streakCurrent: 1,
      streakLongest: 7,
      lastActiveOn: '2026-11-20',
      themePreference: 'system',
      notificationsEnabled: true,
      isAdmin: false,
      deletionRequestedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    xp: 240,
    level: 1,
    xpIntoLevel: 240,
    xpToNextLevel: 260,
    xpPerLevel: 500,
    modulesDone: 1,
    modulesTotal: 4,
    pathProgress: 0.25,
    lessonsDone: 1,
    lessonsTotal: 12,
    challengesSolved: 1,
    challengesTotal: 10,
    badgesEarned: 2,
    badgesTotal: 6,
    streakCurrent: 1,
    streakLongest: 7,
    today: '2026-11-20',
    weekDays: [],
    weekCompleted: 1,
    continueLesson: null,
    continueModule: null,
    challenges,
    modules: [],
    lessons: [],
    paths: [],
    badges: [],
    activityDays: ['2026-11-20'],
  };
}

/** Collects visible text and accessibility labels without serialising props. */
function visibleText(node: ReactTestRendererNode | ReactTestRendererNode[] | null): string[] {
  if (Array.isArray(node)) return node.flatMap(visibleText);
  if (typeof node === 'string') return [node];
  if (typeof node !== 'object' || node === null) return [];
  const props = (node as { props?: Record<string, unknown> }).props ?? {};
  const label = typeof props.accessibilityLabel === 'string' ? [props.accessibilityLabel] : [];
  const children = ((node as { children?: unknown }).children ?? []) as
    | ReactTestRendererNode[]
    | null;
  return [...label, ...visibleText(children)];
}

function renderScreen(Screen: React.ComponentType): string {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <Screen />
      </ThemeProvider>,
    );
  });
  return visibleText(renderer.toJSON()).join(' | ');
}

describe('progress screens share one source of truth', () => {
  beforeEach(() => {
    mockUseProgress.mockReturnValue({
      data: snapshot(),
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useProgress>);
    mockUseChallenges.mockReturnValue({
      data: snapshot().challenges,
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useChallenges>);
    mockUseChallenge.mockReturnValue({
      data: {
        ...snapshot().challenges[0]!,
        payload: { type: 'text', content: 'Evidence' },
        explanation: 'The domain was misspelled.',
      } as ChallengeDetail,
      isPending: false,
      isError: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useChallenge>);
  });

  it('shows identical module/XP/challenge/streak numbers on Home and Profile', () => {
    const home = renderScreen(HomeScreen);
    const profile = renderScreen(ProfileScreen);

    for (const frame of [home, profile]) {
      expect(frame).toContain('240');
      expect(frame).toContain('1');
    }
    expect(home).toContain('1/4');
    expect(home).toContain('25');
    expect(home).toContain('% complete');
    expect(profile).toContain('1 of 4');
    expect(profile).toContain('500');
    expect(profile).toContain('XP in this level');
    expect(home).not.toContain('2/6');
    expect(home).not.toContain('33%');
  });

  it('welcomes first-time learners before they have XP or completed lessons', () => {
    const base = snapshot();
    mockUseProgress.mockReturnValue({
      data: {
        ...base,
        xp: 0,
        lessonsDone: 0,
        profile: { ...base.profile, xp: 0 },
      },
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useProgress>);

    const home = renderScreen(HomeScreen);
    expect(home).toContain('Welcome, Maya');
    expect(home).not.toContain('Welcome back');
  });

  it('welcomes learners back once they have XP or completed lessons', () => {
    const home = renderScreen(HomeScreen);
    expect(home).toContain('Welcome back, Maya');
    expect(home).not.toContain('Welcome, Maya');
  });

  it('greets returning learners by username when one is set', () => {
    const base = snapshot();
    mockUseProgress.mockReturnValue({
      data: {
        ...base,
        profile: { ...base.profile, nickname: 'NightOwl' },
      },
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useProgress>);

    const home = renderScreen(HomeScreen);
    expect(home).toContain('Welcome back, NightOwl');
    expect(home).not.toContain('Welcome back, Maya');
  });

  it('shows the solved count from the shared challenge records on the Challenges tab', () => {
    const challenges = renderScreen(ChallengesScreen);
    expect(challenges).toContain('1 / 10');
    expect(challenges).toContain('Completed');
  });

  it('shows all seven week marks before any learning activity exists', () => {
    const base = snapshot();
    mockUseProgress.mockReturnValue({
      data: {
        ...base,
        streakCurrent: 0,
        weekCompleted: 0,
        activityDays: [],
        weekDays: buildStreakWeek([], '2026-11-20').weekDays,
      },
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useProgress>);

    const streak = renderScreen(StreakScreen);
    expect(streak).toContain('Your streak starts today');
    expect(streak).toContain('Mon, not completed');
    expect(streak).toContain('Sun, not completed');
  });

  it('marks days with completed learning activity', () => {
    const base = snapshot();
    const activeDays = ['2026-11-19', '2026-11-20'];
    mockUseProgress.mockReturnValue({
      data: {
        ...base,
        streakCurrent: 2,
        weekCompleted: 2,
        activityDays: activeDays,
        weekDays: buildStreakWeek(activeDays, '2026-11-20').weekDays,
      },
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useProgress>);

    const streak = renderScreen(StreakScreen);
    expect(streak).toContain('Thu, completed');
    expect(streak).toContain('Fri, completed');
  });

  it('opens a solved challenge as a read-only review without an answer input', () => {
    const detail = renderScreen(ChallengeScreen);
    expect(detail).toContain('Completed earlier, no new XP');
    expect(detail).toContain('The domain was misspelled.');
    expect(detail).not.toContain('Submit answer');
    expect(detail).not.toContain('Type the flag you found');
  });

  it('keeps sample data out of screens — it lives in the demo backend state', () => {
    const appDir = path.join(process.cwd(), 'src', 'app');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx?$/.test(entry.name) && /from\s+['"]@\/data\/demo/.test(fs.readFileSync(full, 'utf8'))) {
          offenders.push(path.relative(process.cwd(), full));
        }
      }
    };
    walk(appDir);
    expect(offenders).toEqual([]);
  });
});
