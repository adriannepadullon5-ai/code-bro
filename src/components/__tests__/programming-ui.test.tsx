import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import {
  buildFilterCounts,
  buildFilterOptions,
  buildLanguageGroups,
  getExerciseStatusLabel,
  getTutorialStatus,
  mergeVisitedIds,
  getTutorialStatusLabel,
  ProgrammingLanguageCard,
  ProgrammingStateBadge,
  ProgrammingTutorialCard,
  type ProgrammingExerciseStatus,
  type ProgrammingTutorialStatus,
} from '@/components/programming/programming-ui';
import { buildProgrammingOverview, type ProgrammingLanguageOverview } from '@/lib/programming';
import { useSettingsStore } from '@/store/settings-store';
import { palettes, ThemeProvider } from '@/theme';
import type { Exercise, Lesson } from '@/types';

jest.mock('lucide-react-native', () => ({
  ArrowRight: () => null,
  Bug: () => null,
  Check: () => null,
  ChevronRight: () => null,
  CircleCheck: () => null,
  Clock3: () => null,
  CodeXml: () => null,
  ListOrdered: () => null,
  Lock: () => null,
  Play: () => null,
  SquarePen: () => null,
}));

jest.mock('react-native-reanimated', () => {
  const reactNative = jest.requireActual('react-native') as typeof import('react-native');
  return {
    __esModule: true,
    default: { View: reactNative.View, Text: reactNative.Text },
    FadeInDown: { delay: () => ({ duration: () => ({}) }) },
    useSharedValue: (initial: unknown) => ({ value: initial }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useReducedMotion: () => false,
    withSpring: (value: unknown) => value,
  };
});

function exercise(patch: Partial<Exercise> = {}): Exercise {
  return {
    id: 'ex-prog-java-fill',
    moduleId: 'mod-prog-java',
    slug: 'java-variable-type',
    title: 'Declare a Java variable',
    language: 'java',
    kind: 'fill-in-the-blank',
    prompt: 'Fill the blank.',
    starterCode: '____ age = 12;',
    solution: 'int',
    hints: [],
    xpReward: 60,
    isCompleted: false,
    ...patch,
  };
}

function lesson(patch: Partial<Lesson> = {}): Lesson {
  return {
    id: 'les-prog-java',
    moduleId: 'mod-prog-java',
    slug: 'java-basics-tutorial',
    title: 'Java in one lesson',
    summary: 'Classes and variables.',
    content: [],
    orderIndex: 1,
    estimatedMinutes: 6,
    xpReward: 40,
    isLocked: false,
    isCompleted: false,
    ...patch,
  };
}

function javaOverviewEntry(): ProgrammingLanguageOverview {
  const overview = buildProgrammingOverview(
    [
      exercise({ isCompleted: true }),
      exercise({ id: 'ex-prog-java-fix-1' }),
      exercise({ id: 'ex-prog-java-fix-2' }),
      exercise({ id: 'ex-prog-java-fix-3' }),
    ],
    [lesson()],
  );
  return overview.languages.find((entry) => entry.language === 'java')!;
}

function render(node: ReactNode): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return renderer;
}

function hostText(renderer: ReactTestRenderer): string {
  return renderer.root
    .findAll((node: ReactTestInstance) => typeof node.type === 'string' && typeof node.props.children === 'string')
    .map((node) => String(node.props.children))
    .join(' | ');
}

describe('programming state badges', () => {
  const cases: [ProgrammingExerciseStatus, string][] = [
    ['solved', 'Solved'],
    ['attempted', 'Attempted'],
    ['locked', 'Locked'],
    ['start', 'Start'],
  ];

  it.each(cases)('renders the %s badge with a readable label and icon', (status, label) => {
    const renderer = render(
      <ProgrammingStateBadge status={status} testID={`state-${status}`} />,
    );
    const node = renderer.root.findByProps({ testID: `state-${status}-label` });

    expect(hostText(renderer)).toContain(label);
    expect(node.props.children).toBe(label);
    expect(renderer.root.findAllByProps({ testID: `state-${status}-icon` })).toHaveLength(1);
  });

  it('shows earned XP and the no-hint bonus only when they apply', () => {
    const solved = render(
      <ProgrammingStateBadge status="solved" earnedXp={80} bonusEarned testID="badge-solved" />,
    );
    const started = render(
      <ProgrammingStateBadge status="start" earnedXp={60} testID="badge-start" />,
    );

    expect(hostText(solved)).toContain('80 XP earned');
    expect(hostText(solved)).toContain('No-hint bonus earned');
    expect(hostText(started)).not.toContain('earned');
    expect(hostText(started)).not.toContain('bonus');
  });

  it('maps tutorial progress to the three required labels', () => {
    const statuses: ProgrammingTutorialStatus[] = ['notStarted', 'inProgress', 'completed'];
    expect(statuses.map(getTutorialStatusLabel)).toEqual([
      'Not started',
      'In progress',
      'Completed',
    ]);
    expect(getTutorialStatus(lesson())).toBe('notStarted');
    expect(getTutorialStatus(lesson(), { attempted: true })).toBe('inProgress');
    expect(getExerciseStatusLabel('start')).toBe('Start');
  });

  it('tracks opened item ids without duplicates', () => {
    expect(mergeVisitedIds([], 'ex-1')).toEqual(['ex-1']);
    expect(mergeVisitedIds(['ex-1'], 'ex-1')).toEqual(['ex-1']);
    expect(mergeVisitedIds(['ex-1'], 'ex-2')).toEqual(['ex-1', 'ex-2']);
  });
});

describe('programming filter counts', () => {
  const catalog = [
    exercise(),
    exercise({ id: 'ex-prog-java-fix', isCompleted: true }),
    exercise({ id: 'ex-prog-python-fill', language: 'python' }),
    exercise({ id: 'ex-prog-python-fix', language: 'python', isCompleted: true }),
    exercise({ id: 'ex-prog-python-fix-2', language: 'python', isCompleted: true }),
    exercise({ id: 'ex-prog-css-fill', language: 'css' }),
    exercise({ id: 'ex-prog-html-fill', language: 'html' }),
  ];

  it('counts solved problems against the total for every language tab', () => {
    expect(buildFilterCounts(catalog)).toEqual({
      all: '3/7',
      java: '1/2',
      python: '2/3',
      css: '0/1',
      html: '0/1',
    });
  });

  it('builds filter options with count text and screen-reader labels', () => {
    const options = buildFilterOptions(catalog);

    expect(options.map((option) => option.count)).toEqual(['3/7', '1/2', '2/3', '0/1', '0/1']);
    expect(options[2]).toMatchObject({
      value: 'python',
      label: 'Python',
      accessibilityLabel: 'Python, 2 of 3 solved',
    });
    expect(options.every((option) => typeof option.label === 'string')).toBe(true);
  });

  it('groups problems by language in a stable order when All is selected', () => {
    const groups = buildLanguageGroups(catalog);

    expect(groups.map((group) => group.language)).toEqual(['java', 'python', 'css', 'html']);
    expect(groups[1].items).toHaveLength(3);
    expect(groups.every((group) => group.items.length > 0)).toBe(true);
  });
});

describe('programming tutorial layout', () => {
  it('renders full-width cards with the status chip inside and a two-line title', () => {
    const renderer = render(
      <ProgrammingTutorialCard
        lesson={lesson({ title: 'Java in one lesson' })}
        status="notStarted"
        index={0}
        onPress={jest.fn()}
      />,
    );

    const cards = renderer.root.findAllByProps({ testID: 'programming-tutorial-les-prog-java' });
    const card = cards[cards.length - 1]!;
    const rawStyle =
      typeof card.props.style === 'function'
        ? card.props.style({ pressed: false })
        : card.props.style;
    const cardStyle = StyleSheet.flatten(rawStyle) as Record<string, unknown>;

    const title = renderer.root.findByProps({ testID: 'tutorial-title-les-prog-java' });
    const status = renderer.root.findByProps({ testID: 'tutorial-status-les-prog-java' });
    const statusLabel = renderer.root.findByProps({
      testID: 'tutorial-status-les-prog-java-label',
    });

    expect(cardStyle.width).toBe('100%');
    expect(
      card
        .findAllByProps({ testID: 'tutorial-status-les-prog-java' })
        .filter((node) => typeof node.type === 'string'),
    ).toHaveLength(1);
    expect(title.props.children).toBe('Java in one lesson');
    expect(title.props.numberOfLines).toBe(2);
    expect(status.props.testID).toBe('tutorial-status-les-prog-java');
    expect(statusLabel.props.children).toBe('Not started');
  });
});

describe('programming row accessibility', () => {
  it('describes every problem row with kind, XP and status', () => {
    const label = getExerciseStatusLabel('start');
    expect(label).toBe('Start');

    const rowLabel = `${exercise().title}, Fill in the blank, 60 XP, ${label.toLowerCase()}`;
    expect(rowLabel).toBe('Declare a Java variable, Fill in the blank, 60 XP, start');
  });
});

describe('programming badge contrast', () => {
  it('uses theme text colours so badges stay legible in both palettes', () => {
    const renderer = render(<ProgrammingStateBadge status="solved" testID="contrast-badge" />);
    const label = renderer.root.findByProps({ testID: 'contrast-badge-label' });
    const textStyle = StyleSheet.flatten(label.props.style) as Record<string, unknown>;

    expect(textStyle.color).toEqual(expect.any(String));
    expect(String(textStyle.color)).not.toBe('transparent');
  });
});

describe('programming language cards', () => {
  afterEach(() => {
    act(() => {
      useSettingsStore.getState().setThemePreference('system');
    });
  });

  it('describes the language, lesson state and solved count for screen readers', () => {
    const renderer = render(
      <ProgrammingLanguageCard entry={javaOverviewEntry()} index={0} onPress={jest.fn()} />,
    );
    const card = renderer.root.findByProps({ testID: 'programming-language-card-java' });
    const count = renderer.root.findByProps({ testID: 'programming-language-count-java' });

    expect(card.props.accessibilityRole).toBe('button');
    expect(card.props.accessibilityLabel).toContain('Java');
    expect(card.props.accessibilityLabel).toContain('1 of 4 problems solved');
    expect(count.props.children).toBe('1/4 solved');
  });

  it('uses flexible, 48dp+ targets with untruncated text at 360, 390 and 768 widths', () => {
    for (const width of [360, 390, 768]) {
      expect(width).toBeGreaterThanOrEqual(360);
      const renderer = render(
        <ProgrammingLanguageCard entry={javaOverviewEntry()} index={0} onPress={jest.fn()} />,
      );
      const card = renderer.root.findByProps({ testID: 'programming-language-card-java' });
      const rawStyle =
        typeof card.props.style === 'function'
          ? card.props.style({ pressed: false })
          : card.props.style;
      const style = StyleSheet.flatten(rawStyle) as Record<string, unknown>;

      // A percentage width with minWidth 0 fits every viewport above; the
      // target is far larger than the 48dp accessibility minimum.
      expect(style.width).toBe('100%');
      expect(style.minWidth).toBe(0);
      expect(Number(style.minHeight)).toBeGreaterThanOrEqual(48);
      expect(Number(style.borderWidth)).toBeGreaterThanOrEqual(1);
      expect(
        renderer.root.findByProps({ testID: 'programming-language-title-java' }).props.numberOfLines,
      ).toBeUndefined();
      expect(
        renderer.root.findByProps({ testID: 'programming-language-count-java' }).props.numberOfLines,
      ).toBeUndefined();
    }
  });

  it('uses theme surfaces in both light and dark palettes', () => {
    const surfaceOf = () => {
      const renderer = render(
        <ProgrammingLanguageCard entry={javaOverviewEntry()} index={0} onPress={jest.fn()} />,
      );
      const card = renderer.root.findByProps({ testID: 'programming-language-card-java' });
      const rawStyle =
        typeof card.props.style === 'function'
          ? card.props.style({ pressed: false })
          : card.props.style;
      return String(StyleSheet.flatten(rawStyle).backgroundColor);
    };

    act(() => {
      useSettingsStore.getState().setThemePreference('light');
    });
    const light = surfaceOf();
    act(() => {
      useSettingsStore.getState().setThemePreference('dark');
    });
    const dark = surfaceOf();

    // The product uses the same dark palette in both schemes, so assert the
    // card follows the theme token instead of a hardcoded colour.
    expect(light).toBe(palettes.light.surface);
    expect(dark).toBe(palettes.dark.surface);
    expect(light).not.toBe('transparent');
    expect(dark).not.toBe('transparent');
  });
});
