import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import {
  DrawerNavigation,
  NAV_ICONS,
  NAV_ICON_SIZE,
  NAV_ICON_STROKE_WIDTH,
  NAV_ITEM_ICON_BOX,
  NavChromeProvider,
  NavItem,
  TopNavigation,
} from '@/components/navigation';
import { ScreenHeader } from '@/components/ui';
import { ThemeProvider } from '@/theme';

const mockConfirm = jest.fn();
const mockIconProps: Record<string, Record<string, unknown>> = {};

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
  const React = jest.requireActual('react') as typeof import('react');
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  // Render a stand-in with the icon's testID so the native geometry assertions
  // can inspect size/strokeWidth without needing a native SVG implementation.
  const icon = (props: Record<string, unknown>) => {
    const id = typeof props.testID === 'string' ? props.testID : 'unknown';
    mockIconProps[id] = props;
    return React.createElement(View as never, { testID: id } as never);
  };
  return {
    ArrowLeft: icon,
    ArrowRight: icon,
    BookOpen: icon,
    ChevronDown: icon,
    CodeXml: icon,
    FileText: icon,
    Flame: icon,
    House: icon,
    LayoutDashboard: icon,
    LogOut: icon,
    Menu: icon,
    Settings2: icon,
    ShieldCheck: icon,
    Trophy: icon,
    UserRound: icon,
    Users: icon,
  };
});

jest.mock('@/lib/confirm', () => ({
  confirmAction: (options: { onConfirm: () => void }) => {
    mockConfirm(options);
    options.onConfirm();
  },
}));

// Fixed insets make the edge-to-edge padding assertions deterministic in Jest.
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 32, right: 8, bottom: 24, left: 4 }),
}));

const profile = { displayName: 'Maya Chen', level: 4, xp: 620 };
const usernameProfile = { ...profile, nickname: 'NightOwl' };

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
    ['home', 'learn', 'programming', 'challenges', 'leaderboard', 'streak', 'profile', 'settings'].forEach((id) =>
      expect(find(renderer, `nav-item-${id}`)).toBeTruthy(),
    );
    expect(find(renderer, 'nav-sign-out')).toBeTruthy();
    expect(find(renderer, 'nav-item-challenges').props.accessibilityState.selected).toBe(true);
    expect(find(renderer, 'nav-item-home').props.accessibilityState.selected).toBe(false);
    expect(find(renderer, 'nav-item-challenges').props.accessibilityLabel).toContain('selected');
  });

  it('shows the username in both navigation modes', () => {
    const drawer = render(
      <DrawerNavigation
        open
        isAdmin={false}
        profile={usernameProfile}
        pathname="/home"
        onOpen={jest.fn()}
        onClose={jest.fn()}
        onSignOut={jest.fn()}
      />,
    );
    const topBar = render(
      <TopNavigation
        isAdmin={false}
        profile={usernameProfile}
        pathname="/home"
        width={1280}
        onSignOut={jest.fn()}
      />,
    );

    expect(JSON.stringify(drawer.toJSON())).toContain('NightOwl');
    expect(JSON.stringify(topBar.toJSON())).toContain('NightOwl');
    expect(JSON.stringify(drawer.toJSON())).not.toContain('Maya Chen');
    expect(JSON.stringify(topBar.toJSON())).not.toContain('Maya Chen');
  });

  it('never shows admin destinations in the learner drawer', () => {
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

    for (const renderer of [learner, admin]) {
      const json = JSON.stringify(renderer.toJSON());
      expect(json).not.toContain('nav-item-admin');
      expect(json).not.toContain('Admin dashboard');
      expect(json).not.toContain('Admin console');
      expect(() => find(renderer, 'nav-item-admin')).toThrow();
      expect(() => find(renderer, 'nav-item-admin-users')).toThrow();
      expect(() => find(renderer, 'nav-item-admin-content')).toThrow();
    }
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
    expect(find(renderer, 'top-nav-link-programming').props.href).toBe('/programming');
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

  it('never shows admin links in the learner top bar', () => {
    const renderer = render(
      <TopNavigation
        isAdmin
        profile={profile}
        pathname="/home"
        width={1280}
        onSignOut={jest.fn()}
      />,
    );
    const json = JSON.stringify(renderer.toJSON());

    expect(json).not.toContain('top-nav-link-admin');
    expect(json).not.toContain('Admin dashboard');
    expect(() => find(renderer, 'top-nav-link-admin')).toThrow();
  });
});

function styleOf(node: ReturnType<ReturnType<typeof render>['root']['find']>) {
  return (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
}

function verticalOffset(style: Record<string, unknown>) {
  const value = (key: string) => (typeof style[key] === 'number' ? (style[key] as number) : 0);
  return value('top') - value('bottom') + value('marginTop') - value('marginBottom');
}

function withAndroid<T>(run: () => T): T {
  const original = Platform.OS;
  jest.replaceProperty(Platform, 'OS', 'android');
  try {
    return run();
  } finally {
    jest.replaceProperty(Platform, 'OS', original);
  }
}

describe('shared nav item geometry', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockIconProps)) delete mockIconProps[key];
  });

  const renderer = render(
    <DrawerNavigation
      open
      isAdmin={false}
      profile={profile}
      pathname="/challenges"
      onOpen={jest.fn()}
      onClose={jest.fn()}
      onSignOut={jest.fn()}
    />,
  );

  it('gives the icon box and label a shared centreline and a real gap', () => {
    const item = find(renderer, 'nav-item-challenges');
    const iconBox = find(renderer, 'nav-item-challenges-icon');
    const label = find(renderer, 'nav-item-challenges-label');
    const row = styleOf(item);
    const box = styleOf(iconBox);
    const text = styleOf(label);

    expect(row.flexDirection).toBe('row');
    expect(row.alignItems).toBe('center');
    expect(Number(row.gap)).toBeGreaterThanOrEqual(12);
    expect(Number(row.gap)).toBeLessThanOrEqual(16);
    expect(box.width).toBe(24);
    expect(box.height).toBe(24);
    // Neither child offsets itself vertically, so 'center' puts both centres
    // on the same line even when the platform font scale grows the label.
    expect(verticalOffset(box)).toBe(verticalOffset(text));
    expect(label.props.numberOfLines).toBe(1);
    expect(text.flexShrink).toBeTruthy();
  });

  it('uses predictable Android text metrics and a full-size 24px glyph', () => {
    withAndroid(() => {
      const android = render(
        <DrawerNavigation
          open
          isAdmin={false}
          profile={profile}
          pathname="/challenges"
          onOpen={jest.fn()}
          onClose={jest.fn()}
          onSignOut={jest.fn()}
        />,
      );
      const text = styleOf(find(android, 'nav-item-challenges-label'));
      const labelBox = styleOf(find(android, 'nav-item-challenges-label-box'));
      const iconBox = styleOf(find(android, 'nav-item-challenges-icon'));

      expect(text.includeFontPadding).toBe(false);
      expect(text.textAlignVertical).toBe('center');
      expect(Number(text.lineHeight)).toBe(20);
      expect(Number(text.minHeight)).toBe(NAV_ITEM_ICON_BOX);
      expect(text.height).toBeUndefined();
      expect(Number(labelBox.minHeight)).toBe(NAV_ITEM_ICON_BOX);
      expect(labelBox.height).toBeUndefined();
      expect(labelBox.justifyContent).toBe('center');
      expect(labelBox.alignItems).toBe('flex-start');
      expect(Number(iconBox.height)).toBe(NAV_ITEM_ICON_BOX);
      expect(iconBox.alignItems).toBe('center');
      expect(iconBox.justifyContent).toBe('center');
      expect(iconBox.overflow).not.toBe('hidden');
      expect(verticalOffset(iconBox)).toBe(0);
      expect(verticalOffset(labelBox)).toBe(0);
      expect(verticalOffset(text)).toBe(0);
      expect(verticalOffset(iconBox)).toBe(verticalOffset(text));

      const glyph = mockIconProps['nav-item-challenges-glyph'];
      expect(glyph).toBeDefined();
      expect(glyph.size).toBe(NAV_ICON_SIZE);
      expect(glyph.strokeWidth).toBe(NAV_ICON_STROKE_WIDTH);
      expect(glyph.style).toBeUndefined();
    });
  });

  it('centres the drawer header labels with the same Android text metrics', () => {
    withAndroid(() => {
      const android = render(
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

      for (const id of ['nav-profile-name', 'nav-profile-level']) {
        const text = styleOf(find(android, id));
        const box = styleOf(find(android, `${id}-box`));

        expect(text.includeFontPadding).toBe(false);
        expect(text.textAlignVertical).toBe('center');
        expect(Number(text.lineHeight)).toBe(20);
        expect(Number(text.minHeight)).toBe(NAV_ITEM_ICON_BOX);
        expect(Number(box.height)).toBe(NAV_ITEM_ICON_BOX);
        expect(box.justifyContent).toBe('center');
        expect(verticalOffset(box)).toBe(verticalOffset(text));
      }
    });
  });

  it('outlines the icon and label boxes in the debug rows', () => {
    const debug = render(
      <NavItem icon={NAV_ICONS.home} label="Home" testID="debug-nav-item" debugOutlines />,
    );

    expect(styleOf(find(debug, 'debug-nav-item-icon')).borderWidth).toBe(1);
    expect(styleOf(find(debug, 'debug-nav-item-label-box')).borderWidth).toBe(1);
  });

  it('uses one 48px pill radius for the selected row', () => {
    const row = styleOf(find(renderer, 'nav-item-challenges'));

    expect(row.minHeight).toBe(48);
    expect(row.height).toBe(48);
    expect(row.borderRadius).toBe(24);
    expect(row.paddingHorizontal).toBe(16);
    expect(row.backgroundColor).toBeTruthy();
  });

  it('pads drawer content by safe-area insets while the panel stays full bleed', () => {
    const panel = styleOf(find(renderer, 'nav-drawer'));

    expect(panel.top).toBe(0);
    expect(panel.bottom).toBe(0);
    expect(panel.backgroundColor).toBeTruthy();
    expect(panel.paddingTop).toBe(32 + 16);
    expect(panel.paddingBottom).toBe(24 + 16);
    expect(panel.paddingLeft).toBe(4 + 16);
    expect(panel.paddingRight).toBe(8 + 16);
  });

  it('shows an avatar, name and level in the drawer header', () => {
    expect(find(renderer, 'nav-profile-avatar')).toBeTruthy();
    expect(renderer.root.findAllByProps({ initials: 'M' }).length).toBeGreaterThan(0);
    expect(find(renderer, 'nav-profile-name').props.children).toBe('Maya Chen');
    expect(find(renderer, 'nav-profile-level').props.children).toBe('Level 4 · 620 XP');
  });

  it('uses the shared item in the learner web overflow menu', () => {
    const web = render(
      <TopNavigation
        isAdmin
        profile={profile}
        pathname="/home"
        width={768}
        onSignOut={jest.fn()}
      />,
    );
    press(web, 'top-nav-overflow');

    expect(find(web, 'top-nav-menu-streak-icon')).toBeTruthy();
    expect(find(web, 'top-nav-menu-streak-label').props.numberOfLines).toBe(1);
    expect(JSON.stringify(web.toJSON())).not.toContain('top-nav-link-admin');
  });
});
