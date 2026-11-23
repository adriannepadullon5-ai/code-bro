import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AdminHeader, AdminMetric, AdminPanel, AdminShell } from '@/components/admin';
import { Text } from '@/components/ui';
import { ThemeProvider } from '@/theme';

const mockViewport = { width: 1280 };

// A proxy keeps React Native's lazy getters intact; spreading the module would
// force TurboModule lookups that do not exist in Jest.
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native') as Record<string | symbol, unknown>;
  return new Proxy(actual, {
    get(target, property, receiver) {
      if (property === 'useWindowDimensions') {
        return () => ({
          width: mockViewport.width,
          height: 800,
          scale: 1,
          fontScale: 1,
        });
      }
      return Reflect.get(target, property, receiver);
    },
  });
});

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
    }) =>
      React.createElement(View as never, { ...rest, accessibilityRole: 'link', href } as never, children),
    usePathname: () => '/admin',
  };
});

jest.mock('lucide-react-native', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  const icon = () => React.createElement(View as never);
  return {
    ArrowLeft: icon,
    FolderOpen: icon,
    LayoutDashboard: icon,
    LogOut: icon,
    ShieldCheck: icon,
    Users: icon,
  };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('@/lib/confirm', () => ({ confirmAction: jest.fn() }));

jest.mock('@/store/auth-store', () => ({
  useAuthStore: (selector: (state: { signOut: () => Promise<void> }) => unknown) =>
    selector({ signOut: jest.fn(async () => undefined) }),
}));

function render(node: ReactElement): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return renderer;
}

function find(renderer: ReactTestRenderer, testID: string) {
  const node = renderer.root.findAllByProps({ testID })[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

describe('admin console chrome', () => {
  beforeEach(() => {
    mockViewport.width = 1280;
  });

  it('uses a permanent sidebar on wide viewports with no learner gamification', () => {
    const renderer = render(
      <AdminShell>
        <Text>Console content</Text>
      </AdminShell>,
    );
    const json = JSON.stringify(renderer.toJSON());

    expect(find(renderer, 'admin-sidebar')).toBeTruthy();
    expect(find(renderer, 'admin-nav-dashboard').props.accessibilityState.selected).toBe(true);
    expect(find(renderer, 'admin-sign-out')).toBeTruthy();
    expect(json).toContain('ADMIN CONSOLE');
    expect(json).toContain('Administrator');
    expect(json).not.toContain('Back to app');
    expect(json).not.toContain('XP');
    expect(json).not.toContain('nav-item-admin');
  });

  it('keeps a permanent icon rail on phones', () => {
    mockViewport.width = 390;
    const renderer = render(
      <AdminShell>
        <Text>Console content</Text>
      </AdminShell>,
    );
    const json = JSON.stringify(renderer.toJSON());

    expect(find(renderer, 'admin-sidebar')).toBeTruthy();
    expect(JSON.stringify(find(renderer, 'admin-sidebar').props.style)).toContain('"width":64');
    expect(find(renderer, 'admin-nav-users').props.accessibilityLabel).toBe('Users');
    expect(find(renderer, 'admin-sign-out')).toBeTruthy();
    expect(() => find(renderer, 'admin-phone-bar')).toThrow();
    expect(() => find(renderer, 'admin-phone-nav')).toThrow();
    expect(json).not.toContain('Back to app');
    expect(json).not.toContain('Level 9');
    expect(json).not.toContain('9999 XP');
  });
});

describe('admin console primitives', () => {
  it('renders breadcrumbs, title and actions in the masthead', () => {
    const renderer = render(
      <AdminHeader
        title="Users"
        breadcrumb={['Console', 'Users']}
        right={<Text testID="header-action">Refresh</Text>}
      />,
    );
    const json = JSON.stringify(renderer.toJSON());

    expect(find(renderer, 'admin-page-title').props.children).toBe('Users');
    expect(find(renderer, 'header-action')).toBeTruthy();
    expect(json).toContain('Console  /  Users');
  });

  it('renders compact panels and metrics', () => {
    const renderer = render(
      <>
        <AdminPanel title="Directory" subtitle="All accounts">
          <Text testID="panel-body">Rows</Text>
        </AdminPanel>
        <AdminMetric label="Accounts" value="42" hint="Current view" tone="brand" />
      </>,
    );

    expect(find(renderer, 'panel-body')).toBeTruthy();
    expect(find(renderer, 'admin-metric-Accounts').props.children).toBe('42');
    expect(JSON.stringify(renderer.toJSON())).toContain('Directory');
  });
});
