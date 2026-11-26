import { describe, expect, it, jest } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import AdminSettingsScreen from '@/app/admin/settings';
import { ThemeProvider } from '@/theme';

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn() }),
}));

jest.mock('lucide-react-native', () => ({
  Check: () => null,
  LogOut: () => null,
  UserRound: () => null,
}));

jest.mock('@/lib/confirm', () => ({ confirmAction: jest.fn() }));

jest.mock('@/store/auth-store', () => ({
  useProfile: () => ({
    id: 'admin-1',
    email: 'admin@example.com',
    displayName: 'Ada Admin',
    isAdmin: true,
  }),
  useAuthStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({ signOut: jest.fn(), updateProfile: jest.fn() }),
}));

jest.mock('@/components/admin', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { View } = jest.requireActual('react-native') as typeof import('react-native');
  return {
    AdminHeader: ({ title, subtitle }: { title: string; subtitle?: string }) =>
      React.createElement(View, {
        testID: 'admin-header',
        accessibilityLabel: `${title} — ${subtitle ?? ''}`,
      }),
    AdminPanel: ({
      title,
      subtitle,
      children,
    }: {
      title: string;
      subtitle?: string;
      children?: ReactNode;
    }) =>
      React.createElement(
        View,
        { testID: `admin-panel-${title}`, accessibilityLabel: subtitle ?? title },
        children,
      ),
  };
});

function render(node: ReactElement): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return renderer;
}

describe('admin Settings screen is dark-only', () => {
  it('keeps Account and Session but renders no Appearance panel', () => {
    const renderer = render(<AdminSettingsScreen />);
    const json = JSON.stringify(renderer.toJSON());

    expect(json).toContain('Account');
    expect(json).toContain('Session');
    expect(json).toContain('Console settings are limited to account name and session.');
    expect(json).not.toContain('Appearance');
    expect(json).not.toContain('Console appearance and account');
    expect(json).not.toContain('Theme preference');
    expect(renderer.root.findAllByProps({ testID: 'admin-panel-Appearance' })).toHaveLength(0);
  });
});
