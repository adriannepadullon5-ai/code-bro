import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactElement } from 'react';
import type { ReactTestRenderer } from 'react-test-renderer';

import { AnimatedFeedback } from '@/components/motion/animated-feedback';
import { AnimatedProgress } from '@/components/motion/animated-progress';
import { BadgePop } from '@/components/motion/badge-pop';
import { Celebration } from '@/components/motion/celebration';
import { CodeRain } from '@/components/motion/code-rain';
import { CountUpNumber } from '@/components/motion/count-up';
import { ThemeProvider } from '@/theme';

let mockReduceMotion = false;

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
}));

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  Check: () => null,
  CircleAlert: () => null,
  CircleCheck: () => null,
  Eye: () => null,
  EyeOff: () => null,
  Info: () => null,
  ShieldCheck: () => null,
  TriangleAlert: () => null,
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
    withSpring: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    withSequence: (...values: unknown[]) => values[values.length - 1],
    cancelAnimation: jest.fn(),
  };
});

function render(element: ReactElement): string {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{element}</ThemeProvider>);
  });
  return JSON.stringify(renderer.toJSON() ?? null);
}

function renderTree(element: ReactElement): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{element}</ThemeProvider>);
  });
  return renderer;
}

describe('Ambient motion accessibility', () => {
  beforeEach(() => {
    mockReduceMotion = false;
  });

  it('renders a static sparkle instead of confetti under reduce motion', () => {
    mockReduceMotion = true;
    const json = render(<Celebration testID="celebration" />);

    expect(json).toContain('"testID":"celebration-static"');
    expect(json).not.toContain('celebration-piece');
  });

  it('caps code rain to a handful of glyphs and renders a static fallback under reduce motion', () => {
    const animated = render(<CodeRain />);
    const dropCount = (animated.match(/"testID":"code-rain-drop"/g) ?? []).length;
    expect(dropCount).toBeGreaterThan(0);
    expect(dropCount).toBeLessThanOrEqual(8);
    expect(animated).not.toContain('code-rain-static');

    mockReduceMotion = true;
    const staticRain = render(<CodeRain />);
    expect(staticRain).toContain('"testID":"code-rain-static"');
    expect(staticRain).not.toContain('"testID":"code-rain-drop"');
  });

  it('keeps progress readable to screen readers', () => {
    const renderer = renderTree(
      <AnimatedProgress value={0.4} accessibilityLabel="Lesson progress" />,
    );
    const bar = renderer.root.findByProps({ accessibilityRole: 'progressbar' });

    expect(bar.props.accessibilityLabel).toBe('Lesson progress');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 40 });
  });

  it('shows the final XP value immediately under reduce motion', () => {
    mockReduceMotion = true;
    const json = render(<CountUpNumber value={1250} testID="xp-count" />);

    expect(json).toContain('1,250');
  });

  it('drops the badge ring under reduce motion but keeps the badge', () => {
    mockReduceMotion = true;
    const json = render(
      <BadgePop earned testID="badge">
        <BadgeLabel />
      </BadgePop>,
    );

    expect(json).toContain('Earned badge');
    expect(json).not.toContain('"testID":"badge-ring"');
  });

  it('keeps text/icon feedback in the tree when motion is reduced', () => {
    mockReduceMotion = true;
    const json = render(
      <AnimatedFeedback correct testID="feedback">
        <BadgeLabel />
      </AnimatedFeedback>,
    );

    expect(json).toContain('Earned badge');
    expect(json).toContain('"testID":"feedback"');
  });
});

function BadgeLabel() {
  return <>{'Earned badge'}</>;
}
