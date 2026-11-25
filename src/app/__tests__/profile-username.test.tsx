import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import ProfileScreen from '@/app/(tabs)/profile';
import { ThemeProvider } from '@/theme';
import type { ProgressSnapshot } from '@/types';

const mockSetNickname = jest.fn(async (_value: string) => {});
const mockRefreshProfile = jest.fn(async () => {});
const mockInvalidateQueries = jest.fn();
const mockUseProgress = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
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

jest.mock('@/components/motion/animated-progress', () => ({
  AnimatedProgress: () => null,
}));

jest.mock('@/components/motion/badge-pop', () => ({ BadgePop: () => null }));

jest.mock('@/components/motion/count-up', () => ({
  CountUpNumber: () => null,
}));

jest.mock('@/services/backend', () => ({
  getBackend: () => ({
    gamification: { setNickname: mockSetNickname },
  }),
}));

jest.mock('@/services/query-client', () => ({
  queryClient: { invalidateQueries: (...args: unknown[]) => mockInvalidateQueries(...args) },
}));

jest.mock('@/hooks/use-progress', () => ({ useProgress: () => mockUseProgress() }));

jest.mock('@/store/auth-store', () => ({
  useProfile: () => ({
    id: 'u1',
    email: 'learner@example.com',
    displayName: 'Maya Chen',
    nickname: 'NightOwl',
    initials: 'MC',
    skillLevel: 'beginner',
    level: 1,
    xp: 240,
    isAdmin: false,
  }),
  useAuthStore: Object.assign(jest.fn(), {
    getState: () => ({ refreshProfile: mockRefreshProfile }),
  }),
}));

const snapshot = {
  xp: 240,
  xpIntoLevel: 240,
  xpToNextLevel: 260,
  xpPerLevel: 500,
  modulesDone: 1,
  modulesTotal: 4,
  pathProgress: 0.25,
  streakCurrent: 1,
  badgesEarned: 0,
} as unknown as ProgressSnapshot;

function render(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <ProfileScreen />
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

describe('profile username editor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseProgress.mockReturnValue({
      data: snapshot,
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    });
  });

  it('shows the username instead of the display name', () => {
    const json = JSON.stringify(render().toJSON());
    expect(json).toContain('NightOwl');
    expect(json).not.toContain('Maya Chen');
  });

  it('rejects XSS payloads before saving', async () => {
    const renderer = render();
    act(() => {
      find(renderer, 'edit-username').props.onPress();
    });

    await act(async () => {
      find(renderer, 'profile-username').props.onChangeText('<script>alert(1)</script>');
    });
    await act(async () => {
      find(renderer, 'profile-username-save').props.onPress();
    });

    expect(mockSetNickname).not.toHaveBeenCalled();
    expect(JSON.stringify(renderer.toJSON())).toContain('Username must be 3 to 20');
  });

  it('trims and saves a valid username, then refreshes the profile', async () => {
    const renderer = render();
    act(() => {
      find(renderer, 'edit-username').props.onPress();
    });

    await act(async () => {
      find(renderer, 'profile-username').props.onChangeText('  NightOwl2  ');
    });
    await act(async () => {
      find(renderer, 'profile-username-save').props.onPress();
    });

    expect(mockSetNickname).toHaveBeenCalledWith('NightOwl2');
    expect(mockRefreshProfile).toHaveBeenCalledTimes(1);
    expect(mockInvalidateQueries).toHaveBeenCalled();
  });
});
