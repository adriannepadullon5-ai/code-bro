import type { AuthStatus } from '@/store/auth-store';

/**
 * Client-side convenience guards. The server re-checks `is_admin` on every
 * admin RPC, so these only decide where to send someone who deep-links into the
 * wrong shell. They are not security checks.
 *
 * Each helper returns the route to replace with, or `null` when the current
 * route is fine.
 */
export function adminRouteRedirect({
  segment,
  status,
  isAdmin,
}: {
  segment: string | undefined;
  status: AuthStatus;
  isAdmin: boolean;
}): string | null {
  if (segment !== 'admin') return null;
  if (status === 'unauthenticated') return '/(auth)/welcome';
  if (!isAdmin) return '/(tabs)/home';
  return null;
}

/**
 * Admins never use the learner shell. Once authentication is known, any
 * learner route (including onboarding and auth screens) opens the console.
 */
export function learnerRouteRedirect({
  segments,
  status,
  isAdmin,
}: {
  segments: string[];
  status: AuthStatus;
  isAdmin: boolean;
}): string | null {
  if (status !== 'authenticated' || !isAdmin) return null;
  if (segments[0] === 'admin') return null;
  return '/admin';
}
