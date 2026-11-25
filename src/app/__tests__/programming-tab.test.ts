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

  it('renders every programming tutorial and problem from the shared catalog', () => {
    const panel = source('src/app/(tabs)/programming.tsx');
    expect(panel).toContain('useProgrammingCatalog()');
    expect(panel).toContain('router.push(`/lesson/${lesson.id}`)');
    expect(panel).toContain('router.push(`/exercise/${exercise.id}`)');
    expect(panel).toContain('programming-filter');
    expect(panel).toContain('EXERCISE_KIND_LABELS[exercise.kind]');
  });

  it('uses a code header icon and a centred, capped content column', () => {
    const panel = source('src/app/(tabs)/programming.tsx');

    expect(panel).toContain('CodeXml');
    expect(panel).not.toContain('ShieldCheck');
    expect(panel).toContain('maxWidth: CONTENT_MAX_WIDTH');
    expect(panel).toContain('alignSelf: \'center\'');
    expect(panel).toContain('paddingHorizontal: spacing.xl');
  });

  it('wires filter counts, grouped problems and offline-aware states', () => {
    const panel = source('src/app/(tabs)/programming.tsx');

    expect(panel).toContain('buildFilterOptions(exercises)');
    expect(panel).toContain('buildLanguageGroups(exercises)');
    expect(panel).toContain('useNetworkState()');
    expect(panel).toContain('LoadingState');
    expect(panel).toContain('ErrorState');
  });

  it('keeps the programming path out of Learn so the content is not duplicated', () => {
    const learn = source('src/app/(tabs)/learn.tsx');
    expect(learn).toContain('PROGRAMMING_PATH_ID');
    expect(PROGRAMMING_PATH_ID).toBe('path-programming');
  });
});
