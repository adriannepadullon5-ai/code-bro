import { describe, expect, it, jest } from '@jest/globals';
import { StyleSheet } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import BootScreen from '@/app/index';
import { ThemeProvider } from '@/theme';

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn() }),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '0.1.0' } },
}));

jest.mock('lucide-react-native', () => ({ ShieldCheck: () => null }));

jest.mock('@/store/auth-store', () => ({
  needsOnboarding: () => false,
  useAuthStore: (selector: (state: { status: string }) => unknown) =>
    selector({ status: 'unauthenticated' }),
  useProfile: () => null,
}));

jest.mock('@/store/settings-store', () => ({
  useSettingsStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      themePreference: 'light',
      notificationsEnabled: true,
      hapticsEnabled: true,
      setThemePreference: jest.fn(),
      setNotificationsEnabled: jest.fn(),
      setHapticsEnabled: jest.fn(),
    }),
}));

function textOf(node: ReactTestInstance): string {
  return node.children
    .map((child) => {
      if (typeof child === 'string') return child;
      if (typeof child === 'number') return String(child);
      if (typeof child === 'object' && child !== null && 'children' in child) {
        return textOf(child as ReactTestInstance);
      }
      return '';
    })
    .join('');
}

function styleOf(node: ReactTestInstance): Record<string, unknown> {
  return StyleSheet.flatten(node.props.style) as Record<string, unknown>;
}

function findHostByTestId(renderer: ReactTestRenderer, testID: string): ReactTestInstance {
  const node = renderer.root
    .findAllByProps({ testID })
    .filter((entry) => typeof entry.type === 'string')
    .at(-1);
  if (!node) throw new Error(`No host node with testID ${testID}`);
  return node;
}

function renderBoot(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <BootScreen />
      </ThemeProvider>,
    );
  });
  return renderer;
}

describe('boot screen brand text', () => {
  it('renders the full wordmark and tagline without line or scale truncation', () => {
    const renderer = renderBoot();
    const wordmark = findHostByTestId(renderer, 'boot-wordmark');
    const tagline = findHostByTestId(renderer, 'boot-tagline');

    expect(textOf(wordmark)).toBe('CodeBro');
    expect(textOf(tagline)).toBe('Learn cybersecurity. Build safer habits.');
    expect(wordmark.props.numberOfLines).toBe(0);
    expect(wordmark.props.maxFontSizeMultiplier).toBe(1.3);
    // Full-width text views stop Android Fabric from shrink-wrapping custom-font
    // text and dropping its trailing glyphs (the "CodeBr" / "Build safer" bug).
    expect(styleOf(wordmark).width).toBe('100%');
    expect(tagline.props.numberOfLines).toBe(0);
    expect(tagline.props.maxFontSizeMultiplier).toBe(1.3);
    expect(styleOf(tagline).width).toBe('100%');

    act(() => renderer.unmount());
  });
});
