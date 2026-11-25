import { describe, expect, it } from '@jest/globals';

import {
  ADMIN_DESTINATIONS,
  ADMIN_NAV_BREAKPOINT,
  adminBreadcrumbForPath,
  adminNavigationMode,
} from '../admin-navigation';

describe('admin navigation', () => {
  it('contains exactly the six console destinations', () => {
    expect(ADMIN_DESTINATIONS.map((item) => item.label)).toEqual([
      'Overview',
      'Content',
      'Learners',
      'Leaderboard',
      'Activity',
      'Settings',
    ]);
    expect(ADMIN_DESTINATIONS.map((item) => item.href)).toEqual([
      '/admin',
      '/admin/content',
      '/admin/learners',
      '/admin/leaderboard',
      '/admin/activity',
      '/admin/settings',
    ]);
  });

  it('contains no learner destinations or sign-out action', () => {
    const json = JSON.stringify(ADMIN_DESTINATIONS);
    for (const forbidden of ['Home', 'Learn', 'Challenges', 'Streak', 'Profile']) {
      expect(json).not.toContain(`"label":"${forbidden}"`);
    }
    expect(json).not.toContain('Sign out');
  });

  it('switches chrome at 768 without changing route state', () => {
    expect(ADMIN_NAV_BREAKPOINT).toBe(768);
    expect(adminNavigationMode(360)).toBe('drawer');
    expect(adminNavigationMode(767)).toBe('drawer');
    expect(adminNavigationMode(768)).toBe('sidebar');
    expect(adminNavigationMode(1280)).toBe('sidebar');
  });

  it('builds console breadcrumbs from the active route', () => {
    expect(adminBreadcrumbForPath('/admin')).toEqual(['Console', 'Overview']);
    expect(adminBreadcrumbForPath('/admin/content/lesson/les-1')).toEqual(['Console', 'Content']);
    expect(adminBreadcrumbForPath('/admin/users')).toEqual(['Console', 'Learners']);
    expect(adminBreadcrumbForPath('/admin/leaderboard')).toEqual(['Console', 'Leaderboard']);
    expect(adminBreadcrumbForPath('/admin/settings')).toEqual(['Console', 'Settings']);
  });
});
