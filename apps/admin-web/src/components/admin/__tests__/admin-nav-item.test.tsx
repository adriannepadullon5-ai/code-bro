import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Platform, StyleSheet } from 'react-native';
import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AdminNavItem } from '@admin/components/admin';
import { ADMIN_DESTINATIONS } from '@admin/lib/admin-navigation';
import { ThemeProvider } from '@/theme';

const iconProps: Record<string, Record<string, unknown>> = {};

jest.mock('expo-router', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  return {
    Link: ({
      children,
      href,
      ...rest
    }: {
      children: React.ReactNode;
      href: string;
      [key: string]: unknown;
    }) => React.createElement(View as never, { ...rest, href } as never, children),
  };
});

jest.mock('lucide-react-native', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  return {
    LayoutDashboard: (props: Record<string, unknown>) =>
      React.createElement(View as never, { ...props, testID: 'glyph-dashboard' } as never),
    FolderOpen: (props: Record<string, unknown>) =>
      React.createElement(View as never, { ...props, testID: 'glyph-content' } as never),
    Users: (props: Record<string, unknown>) =>
      React.createElement(View as never, { ...props, testID: 'glyph-learners' } as never),
    ScrollText: (props: Record<string, unknown>) =>
      React.createElement(View as never, { ...props, testID: 'glyph-activity' } as never),
    Settings2: (props: Record<string, unknown>) =>
      React.createElement(View as never, { ...props, testID: 'glyph-settings' } as never),
    Trophy: (props: Record<string, unknown>) =>
      React.createElement(View as never, { ...props, testID: 'glyph-leaderboard' } as never),
    ShieldCheck: (props: Record<string, unknown>) =>
      React.createElement(View as never, { ...props, testID: 'glyph-chip' } as never),
  };
});

function render(node: ReactElement): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return renderer;
}

function find(renderer: ReactTestRenderer, testID: string) {
  const nodes = renderer.root.findAllByProps({ testID });
  // The composite AdminNavItem and the host View share the same testID.
  const node =
    nodes.find((entry) => entry.props.style !== undefined || entry.props.accessibilityState) ??
    nodes[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

function styleOf(node: ReturnType<ReturnType<typeof render>['root']['find']>) {
  return (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
}

function withAndroid(run: () => void) {
  const original = Platform.OS;
  jest.replaceProperty(Platform, 'OS', 'android');
  try {
    run();
  } finally {
    jest.replaceProperty(Platform, 'OS', original);
  }
}

describe('admin nav item geometry', () => {
  beforeEach(() => {
    for (const key of Object.keys(iconProps)) delete iconProps[key];
  });

  const destination = ADMIN_DESTINATIONS[0]!;

  it('centres the icon and label in a 48px selected pill', () => {
    const renderer = render(
      <AdminNavItem item={destination} testID="admin-row" selected debugOutlines />,
    );
    const row = styleOf(find(renderer, 'admin-row'));
    const icon = styleOf(find(renderer, 'admin-row-icon'));
    const labelBox = styleOf(find(renderer, 'admin-row-label-box'));

    expect(row.height).toBe(48);
    expect(row.minHeight).toBe(48);
    expect(row.borderRadius).toBe(24);
    expect(row.flexDirection).toBe('row');
    expect(row.alignItems).toBe('center');
    expect(row.paddingTop).toBeUndefined();
    expect(row.marginTop).toBeUndefined();
    expect(icon.width).toBe(24);
    expect(icon.height).toBe(24);
    expect(Number(labelBox.minHeight)).toBe(24);
    expect(labelBox.justifyContent).toBe('center');
    expect(styleOf(find(renderer, 'admin-row-icon')).borderWidth).toBe(1);
    expect(styleOf(find(renderer, 'admin-row-label-box')).borderWidth).toBe(1);
  });

  it('uses Android-safe text metrics', () => {
    withAndroid(() => {
      const renderer = render(<AdminNavItem item={destination} testID="admin-android-row" selected />);
      const label = styleOf(find(renderer, 'admin-android-row-label'));

      expect(label.includeFontPadding).toBe(false);
      expect(label.textAlignVertical).toBe('center');
      expect(Number(label.lineHeight)).toBe(20);
      expect(Number(label.minHeight)).toBe(24);
      expect(label.height).toBeUndefined();
    });
  });

  it('announces the selected destination', () => {
    const renderer = render(<AdminNavItem item={destination} testID="admin-a11y-row" selected />);
    const row = find(renderer, 'admin-a11y-row');

    expect(row.props.accessibilityState.selected).toBe(true);
    expect(row.props.accessibilityLabel).toContain('selected');
  });

  it('uses the trophy glyph for the leaderboard destination', () => {
    const leaderboard = ADMIN_DESTINATIONS.find((item) => item.id === 'leaderboard')!;
    const renderer = render(<AdminNavItem item={leaderboard} testID="admin-leader-row" />);

    expect(find(renderer, 'glyph-leaderboard')).toBeTruthy();
  });
});
