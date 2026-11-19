import { describe, expect, it } from '@jest/globals';

import { adminRouteRedirect } from '../admin-access';

describe('admin route guard', () => {
  it('leaves non-admin routes alone', () => {
    expect(
      adminRouteRedirect({ segment: 'settings', status: 'authenticated', isAdmin: false }),
    ).toBeNull();
    expect(
      adminRouteRedirect({ segment: undefined, status: 'authenticated', isAdmin: false }),
    ).toBeNull();
  });

  it('redirects a signed-out deep link to welcome', () => {
    expect(
      adminRouteRedirect({ segment: 'admin', status: 'unauthenticated', isAdmin: false }),
    ).toBe('/(auth)/welcome');
  });

  it('redirects a signed-in non-admin deep link to home', () => {
    expect(
      adminRouteRedirect({ segment: 'admin', status: 'authenticated', isAdmin: false }),
    ).toBe('/(tabs)/home');
  });

  it('allows admins through', () => {
    expect(
      adminRouteRedirect({ segment: 'admin', status: 'authenticated', isAdmin: true }),
    ).toBeNull();
  });
});
