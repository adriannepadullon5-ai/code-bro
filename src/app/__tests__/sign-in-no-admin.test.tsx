import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import SignInScreen from '@/app/(auth)/sign-in';
import { ThemeProvider } from '@/theme';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

jest.mock('@/store/auth-store', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ signIn: jest.fn(), clearError: jest.fn(), error: null }),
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

function render(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <SignInScreen />
      </ThemeProvider>,
    );
  });
  return renderer;
}

describe('sign-in has no admin entry', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('does not render the Admin sign in card', () => {
    const renderer = render();
    const json = JSON.stringify(renderer.toJSON());
    expect(json).not.toContain('Admin sign in');
    expect(json).not.toContain('Managing your academy?');
  });
});
