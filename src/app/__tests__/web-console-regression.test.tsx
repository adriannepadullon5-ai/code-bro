import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import WelcomeScreen from '@/app/(auth)/welcome';
import ChallengesScreen from '@/app/(tabs)/challenges';
import HomeScreen from '@/app/(tabs)/home';
import LearnScreen from '@/app/(tabs)/learn';
import ProfileScreen from '@/app/(tabs)/profile';
import SettingsScreen from '@/app/(tabs)/settings';
import { DrawerNavigation, TopNavigation } from '@/components/navigation';
import { ThemeProvider } from '@/theme';
import type { ProgressSnapshot } from '@/types';
import { useChallenges, useChallenge } from '@/hooks/use-challenges';
import { useProgress } from '@/hooks/use-progress';

jest.mock('expo-router', () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => {
    const React = jest.requireActual<typeof import('react')>('react');
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return React.createElement(View as never, props as never, children);
  },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false }),
  usePathname: () => '/home',
  useSegments: () => [],
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ challengeId: 'chal-web-padlock', quizId: 'quiz-phishing' }),
}));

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

jest.mock('react-native-reanimated', () => {
  const reactNative = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: {
      View: reactNative.View,
      Text: reactNative.Text,
      ScrollView: reactNative.ScrollView,
      Image: reactNative.Image,
      createAnimatedComponent: (component: unknown) => component,
    },
    useSharedValue: (initial: unknown) => ({ value: initial }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useDerivedValue: (factory: () => unknown) => ({ value: factory() }),
    useFrameCallback: () => ({ setActive: jest.fn(), isActive: false }),
    useReducedMotion: () => false,
    withTiming: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    withSequence: (...values: unknown[]) => values[values.length - 1],
    withDelay: (_delay: number, value: unknown) => value,
    cancelAnimation: jest.fn(),
    Easing: { linear: (v: number) => v, ease: (v: number) => v, inOut: (v: number) => v },
    FadeIn: () => ({}),
    FadeInDown: () => ({}),
    FadeInUp: () => ({}),
    ZoomIn: () => ({}),
  };
});

jest.mock('@/components/motion/count-up', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { CountUpNumber: ({ value }: { value: number }) => React.createElement(Text, null, String(value)) };
});

jest.mock('@/hooks/use-hardware-back', () => ({ useHardwareBack: jest.fn() }));
jest.mock('@/services/backend', () => ({ backendMode: 'demo' }));
jest.mock('@/lib/confirm', () => ({ confirmAction: (options: { onConfirm: () => void }) => options.onConfirm() }));

jest.mock('@/store/auth-store', () => ({
  useProfile: () => ({
    id: 'u1',
    email: 'learner@example.com',
    displayName: 'Maya Chen',
    skillLevel: 'beginner',
    isAdmin: false,
    themePreference: 'system',
    notificationsEnabled: true,
    hapticsEnabled: true,
    xp: 240,
    level: 1,
    streakCurrent: 3,
  }),
  useAuthStore: Object.assign(
    (selector: (state: Record<string, unknown>) => unknown) =>
      selector({ signOut: jest.fn(), updateProfile: jest.fn(), refreshProfile: jest.fn() }),
    { getState: () => ({ refreshProfile: jest.fn() }) },
  ),
}));

jest.mock('@/store/settings-store', () => ({
  useSettingsStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      themePreference: 'system',
      notificationsEnabled: true,
      hapticsEnabled: true,
      setThemePreference: jest.fn(),
      setNotificationsEnabled: jest.fn(),
      setHapticsEnabled: jest.fn(),
    }),
}));

jest.mock('@/hooks/use-gamification', () => ({
  useRequestAccountDeletion: () => ({ mutate: jest.fn() }),
  useBadges: () => ({ data: [], isPending: false, isError: false }),
  useCompletedModules: () => ({ data: { completed: 1, total: 4 } }),
  useStreak: () => ({ data: null, isPending: true, isError: false }),
}));

jest.mock('@/hooks/use-challenges', () => ({
  useChallenges: jest.fn(),
  useChallenge: jest.fn(),
  useSubmitAnswer: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useSubmitFlag: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useRevealHint: () => ({ mutate: jest.fn(), isPending: false }),
}));

jest.mock('@/hooks/use-progress', () => ({ useProgress: jest.fn() }));

function snapshot(): ProgressSnapshot {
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
      streakCurrent: 3,
      streakLongest: 7,
      lastActiveOn: '2026-11-20',
      themePreference: 'system',
      notificationsEnabled: true,
      hapticsEnabled: true,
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
    streakCurrent: 3,
    streakLongest: 7,
    today: '2026-11-20',
    weekDays: [],
    weekCompleted: 1,
    continueLesson: null,
    continueModule: null,
    challenges: [],
    modules: [],
    lessons: [],
    paths: [],
    badges: [],
    activityDays: ['2026-11-20'],
  } as unknown as ProgressSnapshot;
}

const navProfile = { displayName: 'Maya Chen', level: 1, xp: 240 };

const cases: [string, () => ReactElement][] = [
  ['Welcome', () => <WelcomeScreen />],
  ['Learn', () => <LearnScreen />],
  ['Challenges', () => <ChallengesScreen />],
  ['Home', () => <HomeScreen />],
  ['Profile', () => <ProfileScreen />],
  ['Settings', () => <SettingsScreen />],
  [
    'drawer',
    () => (
      <DrawerNavigation
        open
        isAdmin={false}
        profile={navProfile}
        pathname="/home"
        onOpen={jest.fn()}
        onClose={jest.fn()}
        onSignOut={jest.fn()}
      />
    ),
  ],
  [
    'top bar',
    () => (
      <TopNavigation
        isAdmin={false}
        profile={navProfile}
        pathname="/home"
        width={1280}
        onSignOut={jest.fn()}
      />
    ),
  ],
];

describe('console-clean route rendering', () => {
  let errorSpy: jest.SpiedFunction<typeof console.error>;
  let warnSpy: jest.SpiedFunction<typeof console.warn>;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (useProgress as jest.MockedFunction<typeof useProgress>).mockReturnValue({
      data: snapshot(),
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useProgress>);
    (useChallenges as jest.MockedFunction<typeof useChallenges>).mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useChallenges>);
    (useChallenge as jest.MockedFunction<typeof useChallenge>).mockReturnValue({
      data: null,
      isPending: true,
      isError: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useChallenge>);
  });

  afterEach(() => {
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it.each(cases)('renders %s without console.error or warnings', (_name, makeElement) => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<ThemeProvider>{makeElement()}</ThemeProvider>);
    });
    expect(renderer.toJSON()).toBeTruthy();
    expect(errorSpy.mock.calls.map((call) => call.map(String).join(' '))).toEqual([]);
    expect(warnSpy.mock.calls.map((call) => call.map(String).join(' '))).toEqual([]);
  });
});
