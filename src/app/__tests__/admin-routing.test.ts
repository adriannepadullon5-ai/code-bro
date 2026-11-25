import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

function source(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

describe('admin routing wiring', () => {
  it('uses both redirect helpers in the root navigator', () => {
    const code = source('src/app/_layout.tsx');

    expect(code).toContain('adminRouteRedirect');
    expect(code).toContain('learnerRouteRedirect');
    expect(code).toContain('profile?.isAdmin');
  });

  it('opens the console from the boot screen for admins', () => {
    const code = source('src/app/index.tsx');

    expect(code).toContain("'/admin'");
    expect(code).toContain('profile?.isAdmin');
  });

  it('never renders the learner shell from the admin layout', () => {
    const code = source('src/app/admin/_layout.tsx');

    expect(code).toContain('<AdminShell>');
    expect(code).not.toContain('AppShell');
    expect(code).not.toContain('DrawerNavigation');
    expect(code).not.toContain('TopNavigation');
  });
});
