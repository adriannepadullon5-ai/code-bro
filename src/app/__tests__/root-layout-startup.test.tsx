import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, jest } from '@jest/globals';

import RootLayout from '@/app/_layout';

jest.mock('expo-router', () => {
  const React = jest.requireActual('react') as typeof import('react');
  return {
    Stack: Object.assign(
      ({ children }: { children?: React.ReactNode }) =>
        React.createElement(React.Fragment, null, children),
      { Screen: () => null },
    ),
    useRouter: () => ({ replace: jest.fn() }),
    useSegments: () => [],
  };
});

jest.mock('expo-font', () => ({
  useFonts: () => [false, undefined] as const,
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => {}),
  hideAsync: jest.fn(async () => {}),
}));

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

jest.mock('lucide-react-native', () => ({
  CircleAlert: () => null,
  ShieldCheck: () => null,
}));

jest.mock('@/store/use-settings-hydrated', () => ({
  useSettingsHydrated: () => false,
}));

jest.mock('@/store/auth-store', () => {
  const hydrate = jest.fn(async () => {});
  const useAuthStore = Object.assign(
    (selector: (state: { status: string; hydrate: () => Promise<void> }) => unknown) =>
      selector({ status: 'loading', hydrate }),
    { getState: () => ({ status: 'loading', hydrate }) },
  );
  return {
    useAuthStore,
    useProfile: () => null,
    needsOnboarding: () => false,
    __hydrate: hydrate,
  };
});

jest.mock('@/services/env', () => {
  const state = {
    isErrorMode: false,
    backendMode: 'demo' as const,
    missingConfigKeys: [] as string[],
  };
  return {
    state,
    get isErrorMode() {
      return state.isErrorMode;
    },
    get backendMode() {
      return state.backendMode;
    },
    get missingConfigKeys() {
      return state.missingConfigKeys;
    },
  };
});

jest.mock('@/hooks/use-offline-sync', () => ({ useOfflineSync: () => {} }));
jest.mock('@/hooks/use-app-foreground-revalidation', () => ({
  useAppForegroundRevalidation: () => {},
}));
jest.mock('@/hooks/use-content-version', () => ({ useContentVersionCheck: () => {} }));
jest.mock('@/lib/admin-access', () => ({
  adminRouteRedirect: () => null,
  learnerRouteRedirect: () => null,
}));
jest.mock('@/services/query-client', () => ({ queryClient: {} }));

function renderedText(tree: ReactTestRenderer): string {
  return JSON.stringify(tree.toJSON());
}

describe('root layout startup failures', () => {
  let tree: ReactTestRenderer | undefined;

  afterEach(() => {
    if (tree) {
      act(() => tree!.unmount());
    }
    tree = undefined;
    const envMock = jest.requireMock('@/services/env') as {
      state: { isErrorMode: boolean; missingConfigKeys: string[] };
    };
    envMock.state.isErrorMode = false;
    envMock.state.missingConfigKeys = [];
  });

  it('renders the config error screen even while fonts/settings/auth gates are unresolved', () => {
    const envMock = jest.requireMock('@/services/env') as {
      state: { isErrorMode: boolean; missingConfigKeys: string[] };
    };
    envMock.state.isErrorMode = true;
    envMock.state.missingConfigKeys = ['EXPO_PUBLIC_SUPABASE_URL'];

    act(() => {
      tree = create(<RootLayout />);
    });

    expect(renderedText(tree!)).toContain('Backend is not configured');
  });

  it('shows a readable retry screen when hydration throws during startup', () => {
    const envMock = jest.requireMock('@/services/env') as { state: { isErrorMode: boolean } };
    envMock.state.isErrorMode = false;

    const authMock = jest.requireMock('@/store/auth-store') as {
      __hydrate: jest.Mock;
    };
    authMock.__hydrate.mockImplementationOnce(() => {
      throw new Error('startup exploded');
    });

    act(() => {
      tree = create(<RootLayout />);
    });

    expect(renderedText(tree!)).toContain('CodeBro could not start');
    expect(renderedText(tree!)).toContain('Retry');
  });
});
