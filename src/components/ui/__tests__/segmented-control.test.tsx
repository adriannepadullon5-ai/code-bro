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
