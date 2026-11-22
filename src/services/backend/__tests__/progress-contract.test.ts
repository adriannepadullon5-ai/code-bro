import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { env } from '@/services/env';

import { createDemoBackend, resetDemoBackend } from '@/services/backend/demo';
import { createSupabaseBackend } from '@/services/backend/supabase';
import type { Backend } from '@/services/backend/types';

type RpcResult = { data: unknown; error: unknown };

const mockClient = {
  rpc: jest.fn<(...args: unknown[]) => Promise<RpcResult>>(),
  getUser: jest.fn<() => Promise<RpcResult>>(),
  from: jest.fn<(...args: unknown[]) => unknown>(),
};

jest.mock('@/services/supabase/client', () => ({
  getSupabaseClient: () => ({
    rpc: (...args: unknown[]) => mockClient.rpc(...args),
    auth: { getUser: () => mockClient.getUser() },
    from: (...args: unknown[]) => mockClient.from(...args),
  }),
}));

const DEMO_EMAIL = env.demoEmail;
const DEMO_PASSWORD = env.demoPassword;

/**
 * Both backends must expose exactly one progress/profile read. The demo backend
 * is exercised against its real state; the Supabase backend is a mocked-client
 * contract test (RPC behaviour itself is proven by the SQL suites, not Jest).
 */
describe.each([
  ['demo', () => createDemoBackend()],
  ['supabase (mocked client contract)', () => createSupabaseBackend()],
])('getProgress on %s', (_name, makeBackend) => {
  beforeEach(async () => {
    mockClient.rpc.mockReset();
    mockClient.getUser.mockReset();
    mockClient.from.mockReset();
    mockClient.getUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    await resetDemoBackend();
  });

  it('returns one coherent progress snapshot for the account', async () => {
    const backend: Backend = makeBackend();
    if (backend.mode === 'demo') {
      await backend.auth.signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    } else {
      mockClient.rpc.mockResolvedValue({
        data: progressRpcPayload(),
        error: null,
      });
    }

    const progress = await backend.gamification.getProgress();
    expect(progress.profile).toBeDefined();
    expect(progress.paths.length).toBeGreaterThan(0);
    expect(progress.modules.length).toBeGreaterThan(0);
    expect(progress.lessons.length).toBeGreaterThan(0);
    expect(progress.challenges.length).toBe(10);
    expect(progress.badges.length).toBeGreaterThan(0);
    expect(progress.activityDays.length).toBeGreaterThan(0);
  });

  it('uses a single progress query rather than many screen-level reads', async () => {
    const backend: Backend = makeBackend();
    if (backend.mode === 'demo') {
      await backend.auth.signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    } else {
      mockClient.rpc.mockResolvedValue({ data: progressRpcPayload(), error: null });
    }
    await backend.gamification.getProgress();
    if (backend.mode === 'supabase') {
      expect(mockClient.rpc).toHaveBeenCalledTimes(1);
      expect(mockClient.rpc).toHaveBeenCalledWith('get_progress');
    }
  });
});

function progressRpcPayload() {
  return {
    profile: {
      id: 'user-1',
      email: 'learner@example.com',
      display_name: 'Learner',
      initials: 'L',
      skill_level: 'beginner',
      interests: ['Phishing & scams'],
      xp: 240,
      level: 1,
      streak_current: 1,
      streak_longest: 7,
      last_active_on: '2026-11-20',
      theme_preference: 'system',
      notifications_enabled: true,
      is_admin: false,
      deletion_requested_at: null,
      created_at: '2026-01-01T00:00:00.000Z',
    },
    paths: [
      {
        id: 'path-everyday-safety',
        slug: 'everyday-safety',
        title: 'Everyday safety',
        description: '',
        difficulty: 'beginner',
        icon: 'shield',
        order_index: 0,
      },
    ],
    modules: [
      {
        id: 'mod-phishing',
        path_id: 'path-everyday-safety',
        slug: 'phishing',
        title: 'Phishing defense',
        description: '',
        icon: 'shield',
        order_index: 0,
        xp_reward: 40,
      },
    ],
    lessons: [
      {
        id: 'les-phish-1',
        module_id: 'mod-phishing',
        slug: 'les-phish-1',
        title: 'Spot the phish',
        summary: '',
        content: [],
        order_index: 0,
        estimated_minutes: 3,
        xp_reward: 40,
        is_completed: true,
      },
    ],
    challenges: Array.from({ length: 10 }, (_, index) => ({
      id: `chal-${index}`,
      slug: `chal-${index}`,
      title: `Challenge ${index}`,
      category: 'phishing',
      difficulty: 'beginner',
      points: 100,
      prompt: 'Inspect the evidence.',
      payload: { type: 'text', content: 'Evidence' },
      estimated_minutes: 3,
      is_solved: index === 0,
      hints: [],
    })),
    badges: [
      {
        id: 'badge-first-lesson',
        slug: 'first-lesson',
        title: 'First lesson',
        description: '',
        icon: 'award',
        earned_at: '2026-11-20T00:00:00.000Z',
      },
    ],
    activity_days: ['2026-11-20'],
  };
}
