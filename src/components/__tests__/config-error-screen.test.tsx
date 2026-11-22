import { describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import { ConfigErrorScreen } from '@/components/config-error-screen';
import { ThemeProvider } from '@/theme';

jest.mock('lucide-react-native', () => ({
  CircleAlert: () => null,
}));

function renderScreen(props?: { missingKeys?: string[] }): string {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <ConfigErrorScreen {...props} />
      </ThemeProvider>,
    );
  });
  return JSON.stringify(renderer.toJSON() ?? null);
}

describe('ConfigErrorScreen', () => {
  it('explains that the backend is not configured and lists both missing keys', () => {
    const json = renderScreen();
    expect(json).toContain('Backend is not configured');
    expect(json).toContain('EXPO_PUBLIC_SUPABASE_URL');
    expect(json).toContain('EXPO_PUBLIC_SUPABASE_ANON_KEY');
    expect(json).toContain('EXPO_PUBLIC_BACKEND_MODE=demo');
  });

  it('lists only the keys that are actually missing', () => {
    const json = renderScreen({ missingKeys: ['EXPO_PUBLIC_SUPABASE_ANON_KEY'] });
    expect(json).toContain('EXPO_PUBLIC_SUPABASE_ANON_KEY');
    expect(json).not.toContain('EXPO_PUBLIC_SUPABASE_URL');
  });

  it('explains an invalid mode when no keys are missing', () => {
    const json = renderScreen({ missingKeys: [] });
    expect(json).toContain('Backend is not configured');
    expect(json).toContain('EXPO_PUBLIC_BACKEND_MODE');
    expect(json).not.toContain('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  });

  it('lists demo variables when demo mode is incomplete', () => {
    const json = renderScreen({
      missingKeys: ['EXPO_PUBLIC_DEMO_EMAIL', 'EXPO_PUBLIC_DEMO_PASSWORD'],
    });
    expect(json).toContain('EXPO_PUBLIC_DEMO_EMAIL');
    expect(json).toContain('EXPO_PUBLIC_DEMO_PASSWORD');
    expect(json).not.toContain('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  });
});
