import type { AuthStatus } from '@/store/auth-store';

/**
 * Client-side convenience guard for admin routes. The server re-checks
 * `is_admin` on every admin RPC, so this only decides where to send someone
 * who deep-links into `/admin/*` without the flag.
 *
 * Returns the route to replace with, or `null` when the current route is fine.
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
