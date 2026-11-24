import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import SettingsScreen from '@/app/(tabs)/settings';
import { ThemeProvider } from '@/theme';

const mockSetNickname = jest.fn(async (_value: string) => {});
const mockSetLeaderboardVisibility = jest.fn(async (_value: boolean) => {});
const mockRefreshProfile = jest.fn(async () => {});
const mockInvalidateQueries = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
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

jest.mock('@/services/backend', () => ({
  backendMode: 'demo',
  getBackend: () => ({
    gamification: {
      setNickname: mockSetNickname,
      setLeaderboardVisibility: mockSetLeaderboardVisibility,
    },
  }),
}));

jest.mock('@/services/query-client', () => ({
  queryClient: {
    invalidateQueries: (...args: unknown[]) => mockInvalidateQueries(...args),
  },
}));

jest.mock('@/hooks/use-gamification', () => ({
  useRequestAccountDeletion: () => ({ mutate: jest.fn(), isPending: false, isError: false }),
}));

jest.mock('@/store/auth-store', () => ({
  useProfile: () => ({
    id: 'user-1',
    email: 'learner@example.com',
    displayName: 'Learner',
    initials: 'L',
    isAdmin: false,
    skillLevel: 'beginner',
    nickname: 'OldNick',
    leaderboardVisible: true,
  }),
  useAuthStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({ signOut: jest.fn(), updateProfile: jest.fn(), refreshProfile: mockRefreshProfile }),
}));

jest.mock('@/store/settings-store', () => ({
  useSettingsStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      themePreference: 'system',
      notificationsEnabled: true,
      hapticsEnabled: false,
      setThemePreference: jest.fn(),
      setNotificationsEnabled: jest.fn(),
      setHapticsEnabled: jest.fn(),
    }),
}));

function render(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <SettingsScreen />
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

describe('leaderboard settings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('saves a validated nickname and refreshes the profile', async () => {
    const renderer = render();
    const field = find(renderer, 'settings-nickname');

    await act(async () => {
      field.props.onChangeText('NewNick');
    });
    await act(async () => {
      find(renderer, 'settings-nickname-save').props.onPress();
    });

    expect(mockSetNickname).toHaveBeenCalledWith('NewNick');
    expect(mockRefreshProfile).toHaveBeenCalledTimes(1);
    expect(mockInvalidateQueries).toHaveBeenCalled();
  });

  it('mirrors leaderboard visibility to the backend RPC', async () => {
    const renderer = render();
    const toggle = find(renderer, 'settings-leaderboard-visible');

    await act(async () => {
      toggle.props.onValueChange(false);
    });

    expect(mockSetLeaderboardVisibility).toHaveBeenCalledWith(false);
    expect(mockRefreshProfile).toHaveBeenCalledTimes(1);
  });
});
