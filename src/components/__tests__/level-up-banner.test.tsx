import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from '@jest/globals';

import { ThemeProvider } from '@/theme';
import { LevelUpBanner } from '@/components/level-up-banner';
import type { XpAward } from '@/types';

jest.mock('lucide-react-native', () => ({
  Sparkles: () => null,
  TrendingUp: () => null,
}));

function renderBanner(award: XpAward | null) {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <LevelUpBanner award={award} />
      </ThemeProvider>,
    );
  });
  const json = renderer ? renderer.toJSON() : null;
  return JSON.stringify(json ?? null);
}

describe('LevelUpBanner', () => {
  it('renders nothing when there is no award', () => {
    expect(renderBanner(null)).toBe('null');
  });

  it('renders nothing when the award did not level up', () => {
    const award: XpAward = {
      xpAwarded: 40,
      xp: 1300,
      level: 3,
      previousLevel: 3,
      leveledUp: false,
    };
    expect(renderBanner(award)).toBe('null');
  });

  it('renders the new level and copy when the user leveled up', () => {
    const json = renderBanner({
      xpAwarded: 120,
      xp: 1500,
      level: 4,
      previousLevel: 3,
      leveledUp: true,
    });

    expect(json).toContain('Level 4 unlocked');
    expect(json).toContain('You moved up from level');
  });

  it('exposes the level-up announcement to accessibility services', () => {
    const award: XpAward = {
      xpAwarded: 120,
      xp: 1500,
      level: 4,
      previousLevel: 3,
      leveledUp: true,
    };
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ThemeProvider>
          <LevelUpBanner award={award} />
        </ThemeProvider>,
      );
    });
    const json = renderer ? renderer.toJSON() : null;

    const card = (json as { props?: { accessibilityLabel?: string } } | null)?.props;
    expect(card?.accessibilityLabel).toBe('Level 4 unlocked');
  });
});
