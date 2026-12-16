/**
 * Console-only navigation rules. No React or React Native imports so the
 * destination list, breakpoint and breadcrumbs can be unit tested directly.
 * Sign out is deliberately absent: it lives inside Admin Settings.
 * Below 900px the narrow notice is shown instead of navigation.
 */

export const ADMIN_NAV_BREAKPOINT = 900;

export type AdminNavigationMode = 'sidebar' | 'narrow';

export function adminNavigationMode(width: number): AdminNavigationMode {
  return width >= ADMIN_NAV_BREAKPOINT ? 'sidebar' : 'narrow';
}

export type AdminDestinationId =
  | 'overview'
  | 'content'
  | 'learners'
  | 'leaderboard'
  | 'activity'
  | 'settings';

export type AdminDestination = {
  id: AdminDestinationId;
  label: string;
  href: string;
  /** Icon key resolved by the console chrome (keeps this module React-free). */
  icon: 'dashboard' | 'content' | 'learners' | 'leaderboard' | 'activity' | 'settings';
};

export const ADMIN_DESTINATIONS: AdminDestination[] = [
  { id: 'overview', label: 'Overview', href: '/admin', icon: 'dashboard' },
  { id: 'content', label: 'Content', href: '/admin/content', icon: 'content' },
  { id: 'learners', label: 'Learners', href: '/admin/learners', icon: 'learners' },
  { id: 'leaderboard', label: 'Leaderboard', href: '/admin/leaderboard', icon: 'leaderboard' },
  { id: 'activity', label: 'Activity', href: '/admin/activity', icon: 'activity' },
  { id: 'settings', label: 'Settings', href: '/admin/settings', icon: 'settings' },
];

export function isAdminDestinationActive(pathname: string, href: string): boolean {
  const path = pathname.replace(/\/$/, '') || '/';
  if (path === href) return true;
  // Overview must not stay selected on every nested console route.
  return href !== '/admin' && path.startsWith(`${href}/`);
}

export function adminBreadcrumbForPath(pathname: string): string[] {
  const path = pathname.replace(/\/$/, '') || '/';
  const destination = ADMIN_DESTINATIONS.find((item) =>
    isAdminDestinationActive(path, item.href === '/admin' ? '/admin' : item.href),
  );
  if (destination) return ['Console', destination.label];
  // Legacy deep links keep the old /admin/users URL alive and map to Learners.
  if (path.startsWith('/admin/users')) return ['Console', 'Learners'];
  return ['Console', 'Admin'];
}

export type AdminBackAction = 'close-drawer' | 'go-back' | 'confirm-exit';

export function resolveAdminBackAction({
  drawerOpen,
  canGoBack,
  isRoot,
}: {
  drawerOpen: boolean;
  canGoBack: boolean;
  isRoot: boolean;
}): AdminBackAction {
  if (drawerOpen) return 'close-drawer';
  if (canGoBack) return 'go-back';
  return 'confirm-exit';
}

export function isAdminRootPath(pathname: string): boolean {
  const path = pathname.replace(/\/$/, '') || '/';
  return path === '/admin' || path === '/admin/users';
}
