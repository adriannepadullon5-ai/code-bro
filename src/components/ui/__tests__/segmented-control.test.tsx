import { describe, expect, it } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { ThemeProvider } from '@/theme';

const options = [
  { value: 'all', label: 'All' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
] as const;

function renderControl(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <SegmentedControl
          accessibilityLabel="Filter modules"
          options={options}
          value="all"
          onChange={() => {}}
        />
      </ThemeProvider>,
    );
  });
  return renderer;
}

function hostNodes(
  renderer: ReactTestRenderer,
  predicate: (node: ReactTestInstance) => boolean,
) {
  return renderer.root.findAll(
    (node) => typeof node.type === 'string' && predicate(node),
  );
}

function flattenStyle(node: { props: { style?: unknown } }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) ?? {}) as Record<
    string,
    unknown
  >;
}

const countedOptions = [
  { value: 'all', label: 'All', count: '4/16', accessibilityLabel: 'All, 4 of 16 solved' },
  { value: 'java', label: 'Java', count: '2/4', accessibilityLabel: 'Java, 2 of 4 solved' },
  { value: 'python', label: 'Python', count: '1/4', accessibilityLabel: 'Python, 1 of 4 solved' },
  { value: 'css', label: 'CSS', count: '0/4', accessibilityLabel: 'CSS, 0 of 4 solved' },
  { value: 'html', label: 'HTML', count: '1/4', accessibilityLabel: 'HTML, 1 of 4 solved' },
] as const;

function renderCountedControl(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <SegmentedControl
          accessibilityLabel="Filter programming problems by language"
          options={countedOptions}
          value="all"
          onChange={() => {}}
          scrollable
          minHeight={48}
          testID="programming-filter"
        />
      </ThemeProvider>,
    );
  });
  return renderer;
}

describe('shared SegmentedControl responsive layout', () => {
  it('gives every segment equal width and a 44px minimum height', () => {
    const segments = hostNodes(renderControl(), (node) => node.props.accessibilityRole === 'radio');

    expect(segments).toHaveLength(3);
    segments.forEach((segment) => {
      const style = flattenStyle(segment);
      expect(style.flex).toBe(1);
      expect(style.minHeight).toBe(44);
      expect(style.height).toBeUndefined();
    });
  });

  it('keeps labels on one line at narrow widths and large font scales', () => {
    const labels = hostNodes(renderControl(), (node) =>
      options.some((option) => option.label === node.props.children),
    );

    expect(labels).toHaveLength(3);
    labels.forEach((label) => {
      expect(label.props.numberOfLines).toBe(1);
    });
  });

  it('renders the selected pill at full height without container insets', () => {
    const renderer = renderControl();
    const groups = hostNodes(renderer, (node) => node.props.accessibilityRole === 'radiogroup');
    const segments = hostNodes(renderer, (node) => node.props.accessibilityRole === 'radio');

    expect(groups).toHaveLength(1);
    expect(segments).toHaveLength(3);
    const groupStyle = flattenStyle(groups[0]);
    expect(groupStyle.flexDirection).toBe('row');
    expect(groupStyle.alignItems).toBe('stretch');
    expect(groupStyle.padding).toBeUndefined();
    expect(groupStyle.paddingVertical).toBeUndefined();

    const selected = flattenStyle(segments[0]);
    const unselected = flattenStyle(segments[1]);
    expect(selected.backgroundColor).not.toBe(unselected.backgroundColor);
    expect(selected.height).toBeUndefined();
  });

  it('matches the selected pill radius to the container and marks selection beyond colour', () => {
    const renderer = renderControl();
    const group = hostNodes(renderer, (node) => node.props.accessibilityRole === 'radiogroup')[0];
    const segments = hostNodes(renderer, (node) => node.props.accessibilityRole === 'radio');
    const groupStyle = flattenStyle(group);
    const selected = flattenStyle(segments[0]);
    const unselected = flattenStyle(segments[1]);

    expect(selected.borderRadius).toBe(groupStyle.borderRadius);
    expect(unselected.borderRadius).toBe(groupStyle.borderRadius);
    expect(segments[0].props.accessibilityState).toEqual({ selected: true });
    expect(segments[1].props.accessibilityState).toEqual({ selected: false });

    expect(
      segments[0]
        .findAllByProps({ testID: 'segmented-indicator-all' })
        .filter((node) => typeof node.type === 'string'),
    ).toHaveLength(1);
    expect(
      segments[1]
        .findAllByProps({ testID: 'segmented-indicator-in_progress' })
        .filter((node) => typeof node.type === 'string'),
    ).toHaveLength(0);
  });
});

describe('scrollable counted SegmentedControl', () => {
  it('renders solved/total counts with 48px touch targets', () => {
    const renderer = renderCountedControl();
    const segments = hostNodes(renderer, (node) => node.props.accessibilityRole === 'radio');

    expect(segments).toHaveLength(5);
    segments.forEach((segment) => {
      const style = flattenStyle(segment);
      expect(style.minHeight).toBe(48);
      expect(style.flex).toBeUndefined();
    });
    expect(hostText(renderer)).toContain('2/4');
    expect(hostText(renderer)).toContain('Python');
  });

  it('gives counted segments a screen-reader-friendly label', () => {
    const renderer = renderCountedControl();
    const java = renderer.root.findByProps({ testID: 'programming-filter-java' });

    expect(java.props.accessibilityLabel).toBe('Java, 2 of 4 solved');
    expect(java.props.accessibilityState).toEqual({ selected: false });
  });

  it('keeps the group semantics when the row scrolls', () => {
    const renderer = renderCountedControl();
    const groups = hostNodes(renderer, (node) => node.props.accessibilityRole === 'radiogroup');

    expect(groups).toHaveLength(1);
    expect(renderer.root.findByProps({ testID: 'programming-filter' })).toBeTruthy();
  });
});

function hostText(renderer: ReactTestRenderer): string {
  return renderer.root
    .findAll((node: ReactTestInstance) => typeof node.type === 'string' && typeof node.props.children === 'string')
    .map((node) => String(node.props.children))
    .join(' | ');
}
