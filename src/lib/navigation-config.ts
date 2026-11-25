/**
 * Pure navigation rules shared by the learner phone drawer and web top bar.
 * No React or React Native imports so the breakpoint, destination and back-order
 * logic can be unit tested in isolation. Admin chrome has its own config.
 */

export const NAV_BREAKPOINT = 768;

export type NavigationMode = 'drawer' | 'top-bar';

export function navigationModeForWidth(width: number): NavigationMode {
  return width < NAV_BREAKPOINT ? 'drawer' : 'top-bar';
}

export type NavDestinationId =
  | 'home'
  | 'learn'
  | 'programming'
  | 'challenges'
  | 'leaderboard'
  | 'streak'
  | 'profile'
  | 'settings'
  | 'sign-out';

export type NavDestination = {
  id: NavDestinationId;
  label: string;
  /** Icon key resolved by the chrome components (keeps this module React-free). */
  icon: string;
  href?: string;
  action?: 'signOut';
};

const STUDENT_DESTINATIONS: NavDestination[] = [
  { id: 'home', label: 'Home', icon: 'home', href: '/home' },
  { id: 'learn', label: 'Learn', icon: 'learn', href: '/learn' },
  { id: 'programming', label: 'Programming', icon: 'programming', href: '/programming' },
  { id: 'challenges', label: 'Challenges', icon: 'challenges', href: '/challenges' },
  { id: 'leaderboard', label: 'Leaderboard', icon: 'leaderboard', href: '/leaderboard' },
  { id: 'streak', label: 'Streak', icon: 'streak', href: '/streak' },
  { id: 'profile', label: 'Profile', icon: 'profile', href: '/profile' },
  { id: 'settings', label: 'Settings', icon: 'settings', href: '/settings' },
  { id: 'sign-out', label: 'Sign out', icon: 'signOut', action: 'signOut' },
];

/** The learner shell is identical for admins: console access lives in /admin. */
export function navigationDestinations(_isAdmin: boolean): NavDestination[] {
  return STUDENT_DESTINATIONS;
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
  '/programming',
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
