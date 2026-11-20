import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { createSupabaseBackend } from '@/services/backend/supabase';

type RpcResult = { data: unknown; error: unknown };

const mockClient = {
  rpc: jest.fn<(...args: unknown[]) => Promise<RpcResult>>(),
  getUser: jest.fn<() => Promise<RpcResult>>(),
  from: jest.fn<(...args: unknown[]) => unknown>(),
};

let challengeColumns = '';

jest.mock('@/services/supabase/client', () => ({
  getSupabaseClient: () => ({
    rpc: (...args: unknown[]) => mockClient.rpc(...args),
    auth: { getUser: () => mockClient.getUser() },
    from: (...args: unknown[]) => mockClient.from(...args),
  }),
}));

describe('Supabase challenge answer contract (mocked client only)', () => {
  beforeEach(() => {
    mockClient.rpc.mockReset();
    mockClient.getUser.mockReset();
    mockClient.from.mockReset();
    challengeColumns = '';
    mockClient.getUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    mockClient.from.mockImplementation((table: unknown) => {
      if (table === 'challenges') {
        return {
          select: (columns: string) => {
            challengeColumns = columns;
            return { order: async () => ({ data: [], error: null }) };
          },
        };
      }
      if (table === 'challenge_solves') {
        return { select: () => ({ eq: async () => ({ data: [], error: null }) }) };
      }
      return { select: () => ({ eq: async () => ({ data: [], error: null }) }) };
    });
    mockClient.rpc.mockImplementation(async (name: unknown) => {
      if (name === 'list_challenge_hints') return { data: [], error: null };
      return { data: {}, error: null };
    });
  });

  it('reads public answer fields but never the hidden correct option id', async () => {
    const backend = createSupabaseBackend();
    await backend.challenges.listChallenges();
    expect(challengeColumns).toContain('answer_type');
    expect(challengeColumns).toContain('options');
    expect(challengeColumns).not.toContain('correct_option_id');
  });

  it('sends answer-type fields to the admin save RPC', async () => {
    mockClient.rpc.mockResolvedValue({ data: { id: 'chal-choice' }, error: null });
    const backend = createSupabaseBackend();
    await backend.admin.saveChallenge({
      id: 'chal-choice',
      slug: 'choice',
      title: 'Choice',
      category: 'web',
      difficulty: 'beginner',
      points: 100,
      prompt: 'Pick one.',
      payload: { type: 'text', content: 'Evidence' },
      answerType: 'multiple_choice',
      options: [
        { id: 'opt-a', label: 'A' },
        { id: 'opt-b', label: 'B' },
      ],
      correctOptionId: 'opt-b',
      flag: '',
      acceptedFlags: [],
      explanation: '',
      estimatedMinutes: 3,
      published: true,
    });

    const call = mockClient.rpc.mock.calls.find((entry) => entry[0] === 'admin_save_challenge');
    expect(call).toBeDefined();
    const args = call![1] as Record<string, unknown>;
    expect(args.p_answer_type).toBe('multiple_choice');
    expect(args.p_options).toEqual([
      { id: 'opt-a', label: 'A' },
      { id: 'opt-b', label: 'B' },
    ]);
    expect(args.p_correct_option_id).toBe('opt-b');
  });
});
