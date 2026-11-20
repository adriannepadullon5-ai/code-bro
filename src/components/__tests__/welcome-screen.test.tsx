import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import WelcomeScreen from '@/app/(auth)/welcome';
import { ThemeProvider } from '@/theme';

let mockReduceMotion = false;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useIsFocused: () => true,
}));

jest.mock('react-native-reanimated', () => {
  const reactNative = jest.requireActual('react-native') as typeof import('react-native');
  return {
    __esModule: true,
    default: { View: reactNative.View, Text: reactNative.Text },
    useSharedValue: (initial: unknown) => ({ value: initial }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useFrameCallback: () => ({ setActive: jest.fn(), isActive: false }),
    useReducedMotion: () => mockReduceMotion,
    withTiming: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    cancelAnimation: jest.fn(),
  };
});

jest.mock('lucide-react-native', () => ({
  ArrowRight: () => null,
  Award: () => null,
  KeyRound: () => null,
  MailWarning: () => null,
  ShieldCheck: () => null,
}));

function renderWelcome(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <WelcomeScreen />
      </ThemeProvider>,
    );
  });
  return renderer;
}

function findByTestId(renderer: ReactTestRenderer, testID: string) {
  const nodes = renderer.root.findAllByProps({ testID });
  const node = nodes.find((entry) => entry.props.accessibilityLabel !== undefined) ?? nodes[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

function countHostByTestId(renderer: ReactTestRenderer, testID: string) {
  return renderer.root
    .findAllByProps({ testID })
    .filter((entry) => typeof entry.type === 'string').length;
}

describe('WelcomeScreen intro carousel', () => {
  beforeEach(() => {
    mockReduceMotion = false;
  });

  it('offers swipe cards, a Next button, labelled page indicators and step text', () => {
    const renderer = renderWelcome();

    for (let index = 0; index < 4; index += 1) {
      expect(findByTestId(renderer, `intro-card-${index}`).props.accessibilityLabel).toContain(
        `Step ${index + 1} of 4`,
      );
      expect(findByTestId(renderer, `intro-page-${index}`).props.accessibilityLabel).toContain(
        `Go to step ${index + 1} of 4`,
      );
    }

    expect(findByTestId(renderer, 'intro-next').props.accessibilityLabel).toBe('Next');
    expect(JSON.stringify(renderer.toJSON())).toContain('Step 1 of 4');

    act(() => {
      findByTestId(renderer, 'intro-next').props.onPress();
    });

    expect(JSON.stringify(renderer.toJSON())).toContain('Step 2 of 4');
    expect(findByTestId(renderer, 'intro-page-1').props.accessibilityState.selected).toBe(true);
  });

  it('uses a cheap static code-rain fallback with reduce motion', () => {
    mockReduceMotion = true;
    const renderer = renderWelcome();

    expect(countHostByTestId(renderer, 'code-rain-static')).toBe(6);
    expect(countHostByTestId(renderer, 'code-rain-drop')).toBe(0);
  });
});
