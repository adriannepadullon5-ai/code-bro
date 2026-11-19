import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import { ScreenHeader } from '@/components/ui/screen-header';
import { ThemeProvider } from '@/theme';

const demoState = { value: true };

jest.mock('@/services/env', () => ({
  get isDemoMode() {
    return demoState.value;
  },
}));

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  ShieldCheck: () => null,
}));

function renderHeader(): string {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <ScreenHeader title="CodeBro" />
      </ThemeProvider>,
    );
  });
  return JSON.stringify(renderer.toJSON() ?? null);
}

describe('ScreenHeader demo label', () => {
  afterEach(() => {
    demoState.value = true;
  });

  it('shows a visible Demo mode label in demo builds', () => {
    demoState.value = true;
    expect(renderHeader()).toContain('Demo mode');
  });

  it('hides the Demo mode label in Supabase builds', () => {
    demoState.value = false;
    expect(renderHeader()).not.toContain('Demo mode');
  });
});
