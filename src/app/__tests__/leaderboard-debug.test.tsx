import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';

import DebugLeaderboardRoute from '@/app/admin/debug-leaderboard';
import { ThemeProvider } from '@/theme';

jest.mock('lucide-react-native', () =>
  new Proxy(
    {},
    {
      get: (_target, name) => {
        if (name === '__esModule') return false;
        return () => null;
      },
    },
  ),
);

function render(): string {
  let renderer!: ReturnType<typeof create>;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <DebugLeaderboardRoute />
      </ThemeProvider>,
    );
  });
  return JSON.stringify(renderer.toJSON() ?? null);
}

describe('leaderboard debug route', () => {
  beforeEach(() => {
    (global as { __DEV__?: boolean }).__DEV__ = true;
  });

  it('shows the fixture states in development', () => {
    const json = render();
    expect(json).toContain('Leaderboard states');
    expect(json).toContain('You passed kianpanuayan!');
    expect(json).toContain('You are hidden from the leaderboard');
    expect(json).toContain('Be the first to earn XP this week');
  });

  it('hides the fixture in release builds', () => {
    (global as { __DEV__?: boolean }).__DEV__ = false;
    expect(render()).toContain('This fixture is unavailable in release builds.');
  });
});
