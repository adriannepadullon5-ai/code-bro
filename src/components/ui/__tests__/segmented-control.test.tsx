import { describe, expect, it } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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

function flattenStyle(node: { props: { style?: unknown } }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
}

describe('shared SegmentedControl responsive layout', () => {
  it('gives every segment equal width and a 44px minimum height', () => {
    const renderer = renderControl();
    const segments = renderer.root.findAllByType(Pressable);

    expect(segments).toHaveLength(3);
    segments.forEach((segment) => {
      const style = flattenStyle(segment);
      expect(style.flex).toBe(1);
      expect(style.minHeight).toBe(44);
      expect(style.height).toBeUndefined();
    });
  });

  it('keeps labels on one line at narrow widths and large font scales', () => {
    const renderer = renderControl();
    const labels = renderer.root.findAllByType(Text).filter((node) => {
      return options.some((option) => node.props.children === option.label);
    });

    expect(labels).toHaveLength(3);
    labels.forEach((label) => {
      expect(label.props.numberOfLines).toBe(1);
    });
  });

  it('renders the selected pill at full height without container insets', () => {
    const renderer = renderControl();
    const group = renderer.root.findAllByType(View).find((node) => {
      return node.props.accessibilityRole === 'radiogroup';
    });
    const segments = renderer.root.findAllByType(Pressable);

    expect(group).toBeDefined();
    const groupStyle = flattenStyle(group!);
    expect(groupStyle.flexDirection).toBe('row');
    expect(groupStyle.alignItems).toBe('stretch');
    expect(groupStyle.padding).toBeUndefined();
    expect(groupStyle.paddingVertical).toBeUndefined();

    const selected = flattenStyle(segments[0]);
    const unselected = flattenStyle(segments[1]);
    expect(selected.backgroundColor).not.toBe(unselected.backgroundColor);
    expect(selected.height).toBeUndefined();
  });
});
