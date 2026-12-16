import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';

import { AdminGate } from '@admin/components/admin-gate';

const mockSignOut = jest.fn(() => Promise.resolve());
const mockState: { status: string; signOut: typeof mockSignOut; signIn: jest.Mock } = {
  status: 'authenticated',
  signOut: mockSignOut,
  signIn: jest.fn(),
};
let mockServerProfile: { isAdmin: boolean } = { isAdmin: false };

jest.mock('@/store/auth-store', () => ({
  useAuthStore: Object.assign((selector: (s: unknown) => unknown) => selector(mockState), {
    getState: () => mockState,
  }),
}));
jest.mock('@/services/backend', () => ({
  getBackend: () => ({ auth: { getSession: () => Promise.resolve({ profile: mockServerProfile }) } }),
}));

async function renderGate() {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(
      <AdminGate>
        <Text>CONSOLE_VISIBLE</Text>
      </AdminGate>,
    );
  });
  await act(async () => {
    await Promise.resolve();
  });
  return JSON.stringify(renderer.toJSON());
}

describe('AdminGate', () => {
  beforeEach(() => {
    mockSignOut.mockClear();
    mockState.status = 'authenticated';
  });

  it('signs out a non-admin and never mounts the console', async () => {
    mockServerProfile = { isAdmin: false };
    const json = await renderGate();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(json).not.toContain('CONSOLE_VISIBLE');
  });

  it('mounts the console for a server-confirmed admin', async () => {
    mockServerProfile = { isAdmin: true };
    const json = await renderGate();
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(json).toContain('CONSOLE_VISIBLE');
  });

  it('shows sign-in and no console when signed out', async () => {
    mockState.status = 'unauthenticated';
    const json = await renderGate();
    expect(json).toContain('Sign in');
    expect(json).not.toContain('CONSOLE_VISIBLE');
  });
});
