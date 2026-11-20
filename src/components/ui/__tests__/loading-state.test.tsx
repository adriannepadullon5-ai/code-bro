import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { CircleAlert } from 'lucide-react-native';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import { EmptyState, LoadingState } from '@/components/ui/states';
import { ThemeProvider } from '@/theme';

let mockReduceMotion = false;

jest.mock('lucide-react-native', () => ({
  CircleAlert: () => null,
}));

jest.mock('react-native-reanimated', () => {
  const reactNative = jest.requireActual('react-native') as typeof import('react-native');
  return {
    __esModule: true,
    default: { View: reactNative.View, Text: reactNative.Text },
    useSharedValue: (initial: unknown) => ({ value: initial }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useReducedMotion: () => mockReduceMotion,
    withTiming: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    cancelAnimation: jest.fn(),
  };
});

function renderLoading(message?: string): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <LoadingState message={message} />
      </ThemeProvider>,
    );
  });
  return renderer;
}

function findHost(renderer: ReactTestRenderer, testID: string) {
  return renderer.root
    .findAllByProps({ testID })
    .filter((node) => typeof node.type === 'string');
}

describe('LoadingState skeleton', () => {
  beforeEach(() => {
    mockReduceMotion = false;
  });

  it('announces its message with a progress role and shows a skeleton instead of a spinner', () => {
    const renderer = renderLoading('Loading your streak…');
    const progress = renderer.root.findByProps({ accessibilityRole: 'progressbar' });

    expect(progress.props.accessibilityLabel).toBe('Loading your streak…');
    expect(findHost(renderer, 'loading-skeleton')).toHaveLength(1);
    expect(findHost(renderer, 'loading-skeleton-static')).toHaveLength(0);
    expect(JSON.stringify(renderer.toJSON())).toContain('Loading your streak…');
  });

  it('uses a static skeleton under reduce motion', () => {
    mockReduceMotion = true;
    const renderer = renderLoading();

    expect(findHost(renderer, 'loading-skeleton-static')).toHaveLength(1);
    expect(findHost(renderer, 'loading-skeleton')).toHaveLength(0);
  });
});

describe('EmptyState mascot', () => {
  it('shows Bro with friendly copy when a mascot line is supplied', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ThemeProvider>
          <EmptyState mascotLine="Nothing here yet" title="No challenges yet" />
        </ThemeProvider>,
      );
    });

    const json = JSON.stringify(renderer.toJSON());
    expect(findHost(renderer, 'empty-state-mascot')).toHaveLength(1);
    expect(json).toContain('Bro says: Nothing here yet');
    expect(json).toContain('Bro the CodeBro mascot');
  });

  it('keeps the generic icon when no mascot line is supplied', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ThemeProvider>
          <EmptyState icon={CircleAlert} title="Nothing here" />
        </ThemeProvider>,
      );
    });

    expect(findHost(renderer, 'empty-state-mascot')).toHaveLength(0);
  });
});
