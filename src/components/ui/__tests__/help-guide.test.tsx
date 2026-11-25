import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import { FirstRunGuideCard, HelpGuide, type GuideStep } from '@/components/ui/help-guide';
import { ThemeProvider } from '@/theme';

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

const steps: GuideStep[] = [
  { title: 'Read the setup', body: 'Look closely at the message.' },
  { title: 'Choose an answer', body: 'Pick the option that fits.' },
  { title: 'Check the reason', body: 'Every result explains itself.' },
];

function renderGuide(onOpen = jest.fn()): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <HelpGuide testID="challenge-help" steps={steps} onOpen={onOpen} />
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

function findPressable(renderer: ReactTestRenderer, testID: string) {
  const node = renderer.root
    .findAllByProps({ testID })
    .find((entry) => typeof entry.props.onPress === 'function');
  if (!node) throw new Error(`No pressable found for ${testID}`);
  return node;
}

describe('shared How it works guide', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exposes a labelled help trigger in the screen body', () => {
    const renderer = renderGuide();
    const trigger = findPressable(renderer, 'challenge-help');

    expect(trigger.props.accessibilityRole).toBe('button');
    expect(trigger.props.accessibilityLabel).toBe('How it works');
    expect(JSON.stringify(renderer.toJSON())).toContain('How it works');
  });

  it('opens an accessible sheet with every guide step and closes it', () => {
    const renderer = renderGuide();
    expect(findHost(renderer, 'help-guide-sheet')).toHaveLength(0);

    const trigger = findPressable(renderer, 'challenge-help');
    act(() => {
      (trigger.props.onPress as () => void)();
    });

    const sheet = findHost(renderer, 'help-guide-sheet');
    expect(sheet).toHaveLength(1);
    expect(sheet[0].props.accessibilityRole).toBeUndefined();
    expect(sheet[0].props.accessible).toBe(true);
    expect(sheet[0].props.accessibilityLabel).toBe('How it works');
    expect(sheet[0].props.accessibilityViewIsModal).toBe(true);
    expect(sheet[0].props.importantForAccessibility).toBe('yes');
    const json = JSON.stringify(renderer.toJSON());
    steps.forEach((step) => {
      expect(json).toContain(step.title);
      expect(json).toContain(step.body);
    });

    const close = findPressable(renderer, 'help-guide-backdrop');
    act(() => {
      (close.props.onPress as () => void)();
    });
    expect(findHost(renderer, 'help-guide-sheet')).toHaveLength(0);
  });

  it('marks the guide as seen when the trigger is opened', () => {
    const onOpen = jest.fn();
    const renderer = renderGuide(onOpen);
    const trigger = findPressable(renderer, 'challenge-help');

    act(() => {
      (trigger.props.onPress as () => void)();
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('first-run Challenges guide card', () => {
  it('shows the card only while it is visible and reports when it is opened', () => {
    const onOpen = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ThemeProvider>
          <FirstRunGuideCard visible onOpen={onOpen} />
        </ThemeProvider>,
      );
    });

    expect(findHost(renderer, 'first-run-guide-card')).toHaveLength(1);
    expect(JSON.stringify(renderer.toJSON())).toContain("New here? Here's how challenges work");

    const trigger = findPressable(renderer, 'challenges-guide-trigger');
    act(() => {
      (trigger.props.onPress as () => void)();
    });
    expect(onOpen).toHaveBeenCalledTimes(1);

    act(() => {
      renderer.update(
        <ThemeProvider>
          <FirstRunGuideCard visible={false} onOpen={onOpen} />
        </ThemeProvider>,
      );
    });
    expect(findHost(renderer, 'first-run-guide-card')).toHaveLength(0);
  });
});
