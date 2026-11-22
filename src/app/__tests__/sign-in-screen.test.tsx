import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { StyleSheet } from 'react-native';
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

function find(renderer: ReactTestRenderer, testID: string) {
  const node = renderer.root.findAllByProps({ testID })[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

function styleOf(node: ReturnType<ReturnType<typeof render>['root']['find']>) {
  return (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
}

describe('sign-in forgot password affordance', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('keeps the link on one line inside a wrapping row and opens the reset route', () => {
    const renderer = render();
    const row = styleOf(find(renderer, 'password-row'));
    const checkbox = styleOf(find(renderer, 'remember-checkbox'));
    const link = find(renderer, 'forgot-password-link');
    const linkStyle = styleOf(link);
    const label = find(renderer, 'forgot-password-label');

    expect(row.flexWrap).toBe('wrap');
    expect(Number(checkbox.flexShrink)).toBeLessThanOrEqual(1);
    expect(checkbox.minWidth).toBe(0);
    expect(linkStyle.flexShrink).toBe(0);
    expect(label.props.numberOfLines).toBe(1);

    act(() => {
      link.props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith('/(auth)/forgot-password');
  });
});
