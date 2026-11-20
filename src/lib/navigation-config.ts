/**
 * Pure navigation rules shared by the phone drawer and the web top bar.
 * No React or React Native imports so the breakpoint, destination and back-order
 * logic can be unit tested in isolation.
 */

export const NAV_BREAKPOINT = 768;

export type NavigationMode = 'drawer' | 'top-bar';

export function navigationModeForWidth(width: number): NavigationMode {
  return width < NAV_BREAKPOINT ? 'drawer' : 'top-bar';
}

export type NavDestinationId =
  | 'home'
  | 'learn'
  | 'challenges'
  | 'leaderboard'
  | 'streak'
  | 'profile'
  | 'settings'
  | 'sign-out'
  | 'admin'
  | 'admin-users'
  | 'admin-content';

export type NavDestination = {
  id: NavDestinationId;
  label: string;
  /** Icon key resolved by the chrome components (keeps this module React-free). */
  icon: string;
  href?: string;
  adminOnly?: boolean;
  action?: 'signOut';
};

const STUDENT_DESTINATIONS: NavDestination[] = [
  { id: 'home', label: 'Home', icon: 'home', href: '/home' },
  { id: 'learn', label: 'Learn', icon: 'learn', href: '/learn' },
  { id: 'challenges', label: 'Challenges', icon: 'challenges', href: '/challenges' },
  { id: 'leaderboard', label: 'Leaderboard', icon: 'leaderboard', href: '/leaderboard' },
  { id: 'streak', label: 'Streak', icon: 'streak', href: '/streak' },
  { id: 'profile', label: 'Profile', icon: 'profile', href: '/profile' },
  { id: 'settings', label: 'Settings', icon: 'settings', href: '/settings' },
  { id: 'sign-out', label: 'Sign out', icon: 'signOut', action: 'signOut' },
];

const ADMIN_DESTINATIONS: NavDestination[] = [
  { id: 'admin', label: 'Admin dashboard', icon: 'admin', href: '/admin', adminOnly: true },
  { id: 'admin-users', label: 'Users', icon: 'users', href: '/admin/users', adminOnly: true },
  { id: 'admin-content', label: 'Content', icon: 'content', href: '/admin/content', adminOnly: true },
];

/** Admin entries are inserted before Sign out so Sign out stays at the bottom. */
export function navigationDestinations(isAdmin: boolean): NavDestination[] {
  if (!isAdmin) return STUDENT_DESTINATIONS;
  return [
    ...STUDENT_DESTINATIONS.slice(0, -1),
    ...ADMIN_DESTINATIONS,
    STUDENT_DESTINATIONS[STUDENT_DESTINATIONS.length - 1],
  ];
}

const BLOCKED_PREFIXES = [
  '/(auth)/welcome',
  '/welcome',
  '/sign-in',
  '/register',
  '/forgot-password',
  '/recovery',
  '/onboarding',
];

/**
 * The edge-swipe drawer gesture would fight the intro carousel, auth text
 * inputs, the timed quiz, the code editor and challenge answer inputs.
 */
export function isDrawerGestureAllowed(pathname: string): boolean {
  const path = pathname.replace(/\/$/, '');
  if (BLOCKED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return false;
  }
  return !/^\/(quiz|exercise|challenge)\//.test(path);
}

const ROOT_SCREENS = [
  '/home',
  '/learn',
  '/challenges',
  '/leaderboard',
  '/streak',
  '/profile',
  '/settings',
  '/admin',
];

export function isRootScreen(pathname: string): boolean {
  const path = pathname.replace(/\/$/, '') || '/';
  return path === '/' || ROOT_SCREENS.includes(path);
}

export type BackAction = 'close-drawer' | 'go-back' | 'confirm-exit' | 'ignore';

export function resolveBackAction({
  drawerOpen,
  canGoBack,
  isRoot,
}: {
  drawerOpen: boolean;
  canGoBack: boolean;
  isRoot: boolean;
}): BackAction {
  if (drawerOpen) return 'close-drawer';
  if (canGoBack) return 'go-back';
  if (isRoot) return 'confirm-exit';
  return 'ignore';
}

/** Number of destinations shown inline before the web overflow menu takes over. */
export function topLinkCapacity(width: number): number {
  if (width < NAV_BREAKPOINT) return 0;
  return width < 1024 ? 3 : 5;
}
