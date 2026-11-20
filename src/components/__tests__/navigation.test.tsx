import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { DrawerNavigation, NavChromeProvider, TopNavigation } from '@/components/navigation';
import { ScreenHeader } from '@/components/ui';
import { ThemeProvider } from '@/theme';

const mockConfirm = jest.fn();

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
    useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => false }),
    usePathname: () => '/home',
    useSegments: () => [],
    useIsFocused: () => true,
  };
});

jest.mock('react-native-reanimated', () => {
  const reactNative = jest.requireActual('react-native') as typeof import('react-native');
  return {
    __esModule: true,
    default: { View: reactNative.View },
    useSharedValue: (initial: unknown) => ({ value: initial }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    withTiming: (value: unknown) => value,
    cancelAnimation: jest.fn(),
    useReducedMotion: () => false,
  };
});

jest.mock('lucide-react-native', () => {
  const empty = () => null;
  return {
    ArrowLeft: empty,
    ArrowRight: empty,
    BookOpen: empty,
    ChevronDown: empty,
    FileText: empty,
    Flame: empty,
    House: empty,
    LayoutDashboard: empty,
    LogOut: empty,
    Menu: empty,
    Settings2: empty,
    ShieldCheck: empty,
    Trophy: empty,
    UserRound: empty,
    Users: empty,
  };
});

jest.mock('@/lib/confirm', () => ({
  confirmAction: (options: { onConfirm: () => void }) => {
    mockConfirm(options);
    options.onConfirm();
  },
}));

const profile = { displayName: 'Maya Chen', level: 4, xp: 620 };

function render(node: ReactElement): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return renderer;
}

function find(renderer: ReactTestRenderer, testID: string) {
  const nodes = renderer.root.findAllByProps({ testID });
  const node = nodes.find((entry) => entry.props.accessibilityLabel !== undefined) ?? nodes[0];
  if (!node) throw new Error(`No node with testID ${testID}`);
  return node;
}

function press(renderer: ReactTestRenderer, testID: string) {
  act(() => {
    find(renderer, testID).props.onPress();
  });
}

describe('phone drawer', () => {
  beforeEach(() => {
    mockConfirm.mockClear();
  });

  it('shows the app mark, learner summary and every student destination', () => {
    const onClose = jest.fn();
    const renderer = render(
      <DrawerNavigation
        open
        isAdmin={false}
        profile={profile}
        pathname="/challenges"
        onOpen={jest.fn()}
        onClose={onClose}
        onSignOut={jest.fn()}
      />,
    );
    const json = JSON.stringify(renderer.toJSON());

    expect(find(renderer, 'nav-drawer')).toBeTruthy();
    expect(json).toContain('Maya Chen');
    expect(json).toContain('Level 4');
    expect(json).toContain('620 XP');
    ['home', 'learn', 'challenges', 'leaderboard', 'streak', 'profile', 'settings'].forEach((id) =>
      expect(find(renderer, `nav-item-${id}`)).toBeTruthy(),
    );
    expect(find(renderer, 'nav-sign-out')).toBeTruthy();
    expect(find(renderer, 'nav-item-challenges').props.accessibilityState.selected).toBe(true);
    expect(find(renderer, 'nav-item-home').props.accessibilityState.selected).toBe(false);
    expect(find(renderer, 'nav-item-challenges').props.accessibilityLabel).toContain('selected');
  });

  it('shows admin destinations only for admins', () => {
    const learner = render(
      <DrawerNavigation
        open
        isAdmin={false}
        profile={profile}
        pathname="/home"
        onOpen={jest.fn()}
        onClose={jest.fn()}
        onSignOut={jest.fn()}
      />,
    );
    expect(() => find(learner, 'nav-item-admin')).toThrow();

    const admin = render(
      <DrawerNavigation
        open
        isAdmin
        profile={profile}
        pathname="/home"
        onOpen={jest.fn()}
        onClose={jest.fn()}
        onSignOut={jest.fn()}
      />,
    );
    expect(find(admin, 'nav-item-admin')).toBeTruthy();
    expect(find(admin, 'nav-item-admin-users')).toBeTruthy();
    expect(find(admin, 'nav-item-admin-content')).toBeTruthy();
  });

  it('closes on scrim tap, item tap and sign-out confirmation', () => {
    const onClose = jest.fn();
    const onSignOut = jest.fn();
    const renderer = render(
      <DrawerNavigation
        open
        isAdmin={false}
        profile={profile}
        pathname="/home"
        onOpen={jest.fn()}
        onClose={onClose}
        onSignOut={onSignOut}
      />,
    );

    press(renderer, 'nav-scrim');
    press(renderer, 'nav-item-learn');
    press(renderer, 'nav-sign-out');

    expect(onClose).toHaveBeenCalledTimes(2);
    expect(mockConfirm).toHaveBeenCalledTimes(1);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('keeps the edge swipe available only when the route allows it', () => {
    const onOpen = jest.fn();
    const renderer = render(
      <DrawerNavigation
        open={false}
        isAdmin={false}
        profile={profile}
        pathname="/quiz/quiz-phishing"
        onOpen={onOpen}
        onClose={jest.fn()}
        onSignOut={jest.fn()}
      />,
    );
    const edge = find(renderer, 'nav-edge-swipe');
    expect(edge.props.accessibilityLabel).toBe('Edge swipe disabled');
  });

  it('exposes a 44px hamburger through the header when a drawer is available', () => {
    const openDrawer = jest.fn();
    const renderer = render(
      <NavChromeProvider openDrawer={openDrawer}>
        <ScreenHeader title="Home" />
      </NavChromeProvider>,
    );
    const hamburger = find(renderer, 'nav-hamburger');
    expect(hamburger.props.accessibilityLabel).toBe('Open navigation menu');
    const styleProp = hamburger.props.style as unknown;
    const resolved =
      typeof styleProp === 'function'
        ? (styleProp as (state: { pressed: boolean }) => unknown)({ pressed: false })
        : styleProp;
    expect(JSON.stringify(resolved)).toContain('44');
    press(renderer, 'nav-hamburger');
    expect(openDrawer).toHaveBeenCalledTimes(1);
  });
});

describe('web top bar', () => {
  beforeEach(() => {
    mockConfirm.mockClear();
  });

  it('renders a brand, centred links and a profile menu', () => {
    const renderer = render(
      <TopNavigation
        isAdmin={false}
        profile={profile}
        pathname="/learn"
        width={1280}
        onSignOut={jest.fn()}
      />,
    );
    const json = JSON.stringify(renderer.toJSON());

    expect(find(renderer, 'top-nav')).toBeTruthy();
    expect(find(renderer, 'top-nav-brand').props.href).toBe('/home');
    expect(find(renderer, 'top-nav-link-home').props.href).toBe('/home');
    expect(find(renderer, 'top-nav-link-learn').props.accessibilityState.selected).toBe(true);
    expect(find(renderer, 'top-nav-link-learn').props.accessibilityLabel).toContain('selected');
    expect(json).toContain('Maya Chen');
    expect(find(renderer, 'top-nav-profile')).toBeTruthy();

    press(renderer, 'top-nav-profile');
    expect(find(renderer, 'top-nav-menu-settings').props.href).toBe('/settings');
    press(renderer, 'top-nav-menu-sign-out');
    expect(mockConfirm).toHaveBeenCalledTimes(1);
  });

  it('moves links that do not fit into an overflow menu', () => {
    const renderer = render(
      <TopNavigation
        isAdmin={false}
        profile={profile}
        pathname="/home"
        width={768}
        onSignOut={jest.fn()}
      />,
    );

    expect(find(renderer, 'top-nav-link-home')).toBeTruthy();
    expect(() => find(renderer, 'top-nav-link-leaderboard')).toThrow();
    press(renderer, 'top-nav-overflow');
    expect(find(renderer, 'top-nav-menu-leaderboard').props.href).toBe('/leaderboard');
    expect(find(renderer, 'top-nav-menu-streak').props.href).toBe('/streak');
  });

  it('shows admin links only for admins', () => {
    const renderer = render(
      <TopNavigation
        isAdmin
        profile={profile}
        pathname="/admin"
        width={1280}
        onSignOut={jest.fn()}
      />,
    );
    expect(find(renderer, 'top-nav-link-admin').props.href).toBe('/admin');
  });
});
