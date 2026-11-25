import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AdminHeader, AdminMetric, AdminPanel, AdminShell } from '@/components/admin';
import { Text } from '@/components/ui';
import { ThemeProvider } from '@/theme';

const mockViewport = { width: 1280 };
let backHandler: (() => boolean) | null = null;
const mockRouter = {
  canGoBack: jest.fn(() => false),
  back: jest.fn(),
  replace: jest.fn(),
};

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
    useRouter: () => mockRouter,
  };
});

jest.mock('lucide-react-native', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  const icon = () => React.createElement(View as never);
  return {
    Activity: icon,
    FolderOpen: icon,
    LayoutDashboard: icon,
    Menu: icon,
    ScrollText: icon,
    Settings2: icon,
    ShieldCheck: icon,
    Trophy: icon,
    Users: icon,
    X: icon,
  };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('@/hooks/use-hardware-back', () => ({
  useHardwareBack: (handler: () => boolean) => {
    backHandler = handler;
  },
}));

jest.mock('@/lib/confirm', () => ({ confirmAction: jest.fn() }));

jest.mock('@/store/auth-store', () => ({
  useProfile: () => ({ id: 'admin-1', displayName: 'Ada Admin', isAdmin: true }),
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
  const nodes = renderer.root.findAllByProps({ testID });
  // Composite admin components forward testID to host nodes; prefer the host
  // node that actually carries the style or accessibility state under test.
  const node =
    nodes.find(
      (entry) =>
        entry.props.style !== undefined ||
        entry.props.accessibilityState !== undefined ||
        entry.props.onPress !== undefined,
    ) ?? nodes[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

function press(renderer: ReactTestRenderer, testID: string) {
  act(() => {
    find(renderer, testID).props.onPress();
  });
}

function resize(width: number) {
  mockViewport.width = width;
}

describe('admin console shell', () => {
  beforeEach(() => {
    backHandler = null;
    mockRouter.canGoBack.mockReturnValue(false);
    mockRouter.back.mockClear();
    mockRouter.replace.mockClear();
    resize(1280);
  });

  it('uses a fixed labelled sidebar on wide viewports', () => {
    const renderer = render(
      <AdminShell>
        <Text>Console content</Text>
      </AdminShell>,
    );
    const json = JSON.stringify(renderer.toJSON());

    expect(find(renderer, 'admin-sidebar')).toBeTruthy();
    const rows: [string, string][] = [
      ['overview', 'Overview'],
      ['content', 'Content'],
      ['learners', 'Learners'],
      ['leaderboard', 'Leaderboard'],
      ['activity', 'Activity'],
      ['settings', 'Settings'],
    ];
    for (const [id, label] of rows) {
      expect(find(renderer, `admin-nav-${id}`)).toBeTruthy();
      expect(json).toContain(label);
    }
    expect(find(renderer, 'admin-admin-chip')).toBeTruthy();
    expect(json).toContain('Ada Admin');
    expect(json).not.toContain('Back to app');
    expect(json).not.toContain('XP');
    expect(json).not.toContain('nav-item-admin');
    expect(() => find(renderer, 'admin-menu-button')).toThrow();
    expect(() => find(renderer, 'admin-drawer')).toThrow();
  });

  it('uses an on-demand labelled drawer with no icon rail on phones', () => {
    resize(390);
    const renderer = render(
      <AdminShell>
        <Text>Console content</Text>
      </AdminShell>,
    );

    expect(find(renderer, 'admin-menu-button')).toBeTruthy();
    expect(() => find(renderer, 'admin-sidebar')).toThrow();
    expect(() => find(renderer, 'admin-drawer')).toThrow();
    expect(() => find(renderer, 'admin-icon-rail')).toThrow();

    press(renderer, 'admin-menu-button');
    expect(find(renderer, 'admin-drawer')).toBeTruthy();
    for (const id of ['overview', 'content', 'learners', 'leaderboard', 'activity', 'settings']) {
      expect(find(renderer, `admin-drawer-nav-${id}`)).toBeTruthy();
    }
    expect(find(renderer, 'admin-admin-chip')).toBeTruthy();

    press(renderer, 'admin-drawer-scrim');
    expect(() => find(renderer, 'admin-drawer')).toThrow();
  });

  it('closes the drawer before walking the back stack', () => {
    resize(390);
    mockRouter.canGoBack.mockReturnValue(true);
    const renderer = render(
      <AdminShell>
        <Text>Console content</Text>
      </AdminShell>,
    );
    expect(backHandler).toBeTruthy();

    press(renderer, 'admin-menu-button');
    act(() => {
      expect(backHandler!()).toBe(true);
    });
    expect(() => find(renderer, 'admin-drawer')).toThrow();
    expect(mockRouter.back).not.toHaveBeenCalled();

    act(() => {
      expect(backHandler!()).toBe(true);
    });
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('switches chrome at 768 while keeping the active console route', () => {
    resize(360);
    const renderer = render(
      <AdminShell>
        <Text>Console content</Text>
      </AdminShell>,
    );
    expect(find(renderer, 'admin-menu-button')).toBeTruthy();

    resize(768);
    act(() => {
      renderer.update(
        <ThemeProvider>
          <AdminShell>
            <Text>Console content</Text>
          </AdminShell>
        </ThemeProvider>,
      );
    });

    expect(() => find(renderer, 'admin-menu-button')).toThrow();
    expect(find(renderer, 'admin-sidebar')).toBeTruthy();
    expect(find(renderer, 'admin-nav-overview').props.accessibilityState.selected).toBe(true);
  });
});

describe('admin console primitives', () => {
  it('renders breadcrumb, title and action on one non-overlapping row', () => {
    const renderer = render(
      <AdminHeader
        title="Users"
        breadcrumb={['Console', 'Learners']}
        right={<Text testID="header-action">Refresh</Text>}
      />,
    );

    expect(find(renderer, 'admin-page-title').props.children).toBe('Users');
    expect(find(renderer, 'header-action')).toBeTruthy();
    expect(JSON.stringify(renderer.toJSON())).toContain('Console / Learners');
    const row = find(renderer, 'admin-page-header-row');
    expect(JSON.stringify(row.props.style)).toContain('"flexDirection":"row"');
    expect(JSON.stringify(row.props.style)).not.toContain('"position":"absolute"');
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
