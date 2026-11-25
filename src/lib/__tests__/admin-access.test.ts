import { describe, expect, it } from '@jest/globals';

import { adminRouteRedirect, learnerRouteRedirect } from '../admin-access';

describe('admin route guard', () => {
  it('sends a non-admin away from admin deep links', () => {
    expect(
      adminRouteRedirect({ segment: 'admin', status: 'authenticated', isAdmin: false }),
    ).toBe('/(tabs)/home');
  });

  it('leaves non-admin learner routes alone', () => {
    expect(
      adminRouteRedirect({ segment: 'settings', status: 'authenticated', isAdmin: false }),
    ).toBeNull();
  });

  it('sends an unauthenticated admin deep link to sign-in', () => {
    expect(
      adminRouteRedirect({ segment: 'admin', status: 'unauthenticated', isAdmin: true }),
    ).toBe('/(auth)/welcome');
  });

  it('allows admins to stay in the console', () => {
    expect(
      adminRouteRedirect({ segment: 'admin', status: 'authenticated', isAdmin: true }),
    ).toBeNull();
  });
});

describe('learner route guard', () => {
  it('opens the console for an authenticated admin at boot', () => {
    expect(learnerRouteRedirect({ segments: [], status: 'authenticated', isAdmin: true })).toBe(
      '/admin',
    );
  });

  it('redirects admins from every learner deep link', () => {
    const paths = [
      ['(tabs)', 'home'],
      ['(tabs)', 'learn'],
      ['challenges', 'chal-1'],
      ['leaderboard'],
      ['streak'],
      ['profile'],
      ['settings'],
      ['module', 'mod-1'],
      ['lesson', 'les-1'],
      ['exercise', 'ex-1'],
      ['quiz', 'quiz-1'],
      ['(auth)', 'welcome'],
      ['onboarding'],
    ];

    for (const segments of paths) {
      expect(
        learnerRouteRedirect({ segments, status: 'authenticated', isAdmin: true }),
      ).toBe('/admin');
    }
  });

  it('leaves admins in the console', () => {
    expect(
      learnerRouteRedirect({ segments: ['admin', 'activity'], status: 'authenticated', isAdmin: true }),
    ).toBeNull();
  });

  it('does not redirect learners or unauthenticated users', () => {
    expect(
      learnerRouteRedirect({ segments: ['(tabs)', 'home'], status: 'authenticated', isAdmin: false }),
    ).toBeNull();
    expect(
      learnerRouteRedirect({ segments: ['(tabs)', 'home'], status: 'unauthenticated', isAdmin: true }),
    ).toBeNull();
    expect(
      learnerRouteRedirect({ segments: [], status: 'loading', isAdmin: true }),
    ).toBeNull();
  });
});
