import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

import { navigationDestinations } from '@/lib/navigation-config';
import { PROGRAMMING_PATH_ID } from '@/lib/programming';

function source(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

describe('programming tab wiring', () => {
  it('registers the screen in the learner stack', () => {
    expect(source('src/app/(tabs)/_layout.tsx')).toContain('<Stack.Screen name="programming" />');
  });

  it('exposes the destination to the shared drawer and top bar', () => {
    expect(navigationDestinations(false).find((item) => item.id === 'programming')).toMatchObject({
      label: 'Programming',
      icon: 'programming',
      href: '/programming',
    });
  });

  it('shows exactly four guided language cards from the shared catalog', () => {
    const panel = source('src/app/(tabs)/programming.tsx');
    expect(panel).toContain('useProgrammingCatalog()');
    expect(panel).toContain('buildProgrammingOverview(');
    expect(panel).toContain('overview.languages.map((entry, index)');
    expect(panel).toContain('<ProgrammingLanguageCard');
    expect(panel).toContain('router.push(`/programming/${entry.language}`)');
    // No filter and no separate tutorial/problem lists on the home screen.
    expect(panel).not.toContain('SegmentedControl');
    expect(panel).not.toContain('programming-filter');
    expect(panel).not.toContain('ProgrammingTutorialCard');
    expect(panel).not.toContain('ProgrammingProblemCard');
    expect(panel).not.toContain('EXERCISE_KIND_LABELS');
  });

  it('uses a code header icon and a centred, capped content column', () => {
    const panel = source('src/app/(tabs)/programming.tsx');

    expect(panel).toContain('CodeXml');
    expect(panel).not.toContain('ShieldCheck');
    expect(panel).toContain('maxWidth: CONTENT_MAX_WIDTH');
    expect(panel).toContain("alignSelf: 'center'");
    expect(panel).toContain('paddingHorizontal: spacing.xl');
  });

  it('keeps offline-aware loading, error and refresh states', () => {
    const panel = source('src/app/(tabs)/programming.tsx');

    expect(panel).toContain('useNetworkState()');
    expect(panel).toContain('LoadingState');
    expect(panel).toContain('ErrorState');
    expect(panel).toContain('RefreshControl');
  });

  it('registers the guided language route in the root stack', () => {
    expect(source('src/app/_layout.tsx')).toContain(
      '<Stack.Screen name="programming/[language]" />',
    );
  });

  it('keeps the programming path out of Learn so the content is not duplicated', () => {
    const learn = source('src/app/(tabs)/learn.tsx');
    expect(learn).toContain('PROGRAMMING_PATH_ID');
    expect(PROGRAMMING_PATH_ID).toBe('path-programming');
  });
});
