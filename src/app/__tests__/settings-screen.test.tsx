import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type {
  ReactTestRendererJSON,
  ReactTestRendererNode,
  ReactTestRenderer,
} from 'react-test-renderer';

import SettingsScreen from '@/app/(tabs)/settings';
import { ThemeProvider } from '@/theme';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
  }),
}));

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  Bell: () => null,
  ChevronRight: () => null,
  Moon: () => null,
  Settings2: () => null,
  Shield: () => null,
  ShieldCheck: () => null,
  Smartphone: () => null,
  Sun: () => null,
  Trash2: () => null,
}));

jest.mock('@/services/backend', () => ({ backendMode: 'demo' }));

jest.mock('@/hooks/use-gamification', () => ({
  useRequestAccountDeletion: () => ({ mutate: jest.fn() }),
}));

jest.mock('@/store/auth-store', () => ({
  useProfile: () => ({
    id: 'user-1',
    email: 'learner@example.com',
    displayName: 'Learner',
    isAdmin: false,
    skillLevel: 'beginner',
    themePreference: 'system',
    notificationsEnabled: true,
    hapticsEnabled: true,
  }),
  useAuthStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({ signOut: jest.fn(), updateProfile: jest.fn() }),
}));

jest.mock('@/store/settings-store', () => ({
  useSettingsStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      notificationsEnabled: true,
      hapticsEnabled: true,
      setNotificationsEnabled: jest.fn(),
      setHapticsEnabled: jest.fn(),
    }),
}));

/** Raw string children of a host View are invalid on native. */
function strayTextNodes(
  node: ReactTestRendererNode | ReactTestRendererJSON[] | null,
): string[] {
  if (Array.isArray(node)) return node.flatMap(strayTextNodes);
  if (typeof node !== 'object' || node === null) return [];
  const found: string[] = [];
  if (node.type === 'View') {
    for (const child of node.children ?? []) {
      if (typeof child === 'string') found.push(child);
    }
  }
  for (const child of node.children ?? []) {
    found.push(...strayTextNodes(child));
  }
  return found;
}

describe('SettingsScreen JSX hygiene', () => {
  let errorSpy: jest.SpiedFunction<typeof console.error>;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('renders without stray whitespace text nodes inside View', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ThemeProvider>
          <SettingsScreen />
        </ThemeProvider>,
      );
    });

    const json = renderer.toJSON();
    expect(JSON.stringify(json)).toContain('About');
    expect(strayTextNodes(json)).toEqual([]);
    const textNodeWarnings = errorSpy.mock.calls.filter((call) =>
      String(call[0]).includes('Unexpected text node'),
    );
    expect(textNodeWarnings).toEqual([]);
  });

  it('renders without an Appearance section or theme control', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ThemeProvider>
          <SettingsScreen />
        </ThemeProvider>,
      );
    });

    const json = JSON.stringify(renderer.toJSON());
    expect(json).toContain('Preferences');
    expect(json).not.toContain('Appearance');
    expect(json).not.toContain('Theme preference');
    expect(json).not.toContain('Choose how CodeBro looks');
  });
});
