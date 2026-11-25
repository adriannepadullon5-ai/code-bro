import { describe, expect, it } from '@jest/globals';

import {
  NAV_BREAKPOINT,
  isDrawerGestureAllowed,
  isRootScreen,
  navigationDestinations,
  navigationModeForWidth,
  resolveBackAction,
  topLinkCapacity,
} from '../navigation-config';

describe('width breakpoint', () => {
  it('uses a drawer below 768 and a top bar at 768 and above', () => {
    expect(NAV_BREAKPOINT).toBe(768);
    expect(navigationModeForWidth(360)).toBe('drawer');
    expect(navigationModeForWidth(767)).toBe('drawer');
    expect(navigationModeForWidth(768)).toBe('top-bar');
    expect(navigationModeForWidth(1280)).toBe('top-bar');
  });
});

describe('destinations', () => {
  it('lists every student destination', () => {
    const labels = navigationDestinations(false).map((item) => item.label);
    expect(labels).toEqual([
      'Home',
      'Learn',
      'Programming',
      'Challenges',
      'Leaderboard',
      'Streak',
      'Profile',
      'Settings',
      'Sign out',
    ]);
  });

  it('never adds admin destinations to the learner shell', () => {
    const student = navigationDestinations(false);
    const admin = navigationDestinations(true);
    expect(student.some((item) => item.href?.startsWith('/admin'))).toBe(false);
    expect(admin.some((item) => item.href?.startsWith('/admin'))).toBe(false);
    expect(admin).toEqual(student);
    expect(admin.some((item) => item.label === 'Admin dashboard')).toBe(false);
    expect(admin.some((item) => item.label === 'Users')).toBe(false);
    expect(admin.some((item) => item.label === 'Content')).toBe(false);
  });

  it('marks sign out as an action rather than a link', () => {
    const signOut = navigationDestinations(false).find((item) => item.id === 'sign-out');
    expect(signOut?.action).toBe('signOut');
    expect(signOut?.href).toBeUndefined();
  });
});

describe('edge-swipe gesture scope', () => {
  it('allows the gesture on main app screens', () => {
    ['/home', '/learn', '/programming', '/challenges', '/leaderboard', '/streak', '/profile', '/settings', '/admin'].forEach(
      (path) => expect(isDrawerGestureAllowed(path)).toBe(true),
    );
  });

  it('disables the gesture on welcome, auth and onboarding', () => {
    ['/(auth)/welcome', '/sign-in', '/register', '/forgot-password', '/recovery', '/onboarding'].forEach(
      (path) => expect(isDrawerGestureAllowed(path)).toBe(false),
    );
  });

  it('disables the gesture in a timed quiz, the code editor and answer inputs', () => {
    [
      '/quiz/quiz-phishing',
      '/quiz/quiz-phishing/results',
      '/exercise/ex-url-safety',
      '/challenge/chal-phish-invoice',
    ].forEach((path) => expect(isDrawerGestureAllowed(path)).toBe(false));
  });
});

describe('hardware back order', () => {
  it('closes the drawer first', () => {
    expect(resolveBackAction({ drawerOpen: true, canGoBack: true, isRoot: true })).toBe('close-drawer');
  });

  it('walks back through the stack before asking to exit', () => {
    expect(resolveBackAction({ drawerOpen: false, canGoBack: true, isRoot: false })).toBe('go-back');
    expect(resolveBackAction({ drawerOpen: false, canGoBack: true, isRoot: true })).toBe('go-back');
  });

  it('asks before exiting on a root screen', () => {
    expect(resolveBackAction({ drawerOpen: false, canGoBack: false, isRoot: true })).toBe('confirm-exit');
    expect(resolveBackAction({ drawerOpen: false, canGoBack: false, isRoot: false })).toBe('ignore');
  });

  it('recognises root screens', () => {
    expect(isRootScreen('/home')).toBe(true);
    expect(isRootScreen('/challenges')).toBe(true);
    expect(isRootScreen('/programming')).toBe(true);
    expect(isRootScreen('/quiz/quiz-phishing')).toBe(false);
  });
});

describe('top-bar overflow', () => {
  it('shows no inline links on phone widths and more links as width grows', () => {
    expect(topLinkCapacity(360)).toBe(0);
    expect(topLinkCapacity(767)).toBe(0);
    expect(topLinkCapacity(768)).toBe(3);
    expect(topLinkCapacity(1024)).toBe(5);
    expect(topLinkCapacity(1280)).toBe(5);
  });
});
