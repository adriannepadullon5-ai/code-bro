import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

const screens = [
  'src/app/admin/index.tsx',
  'src/app/admin/content/index.tsx',
  'src/app/admin/learners.tsx',
  'src/app/admin/leaderboard.tsx',
  'src/app/admin/activity.tsx',
  'src/app/admin/settings.tsx',
];

function source(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

describe('admin screen states', () => {
  it.each(screens)('%s renders loading, empty and error states', (relativePath) => {
    const code = source(relativePath);

    expect(code).toContain('LoadingState');
    expect(code).toContain('EmptyState');
    expect(code).toContain('ErrorState');
  });

  it('gives every screen a consistent console page header', () => {
    for (const relativePath of screens) {
      const code = source(relativePath);
      expect(code).toContain('<AdminHeader');
      expect(code).toContain('breadcrumb={[');
    }
  });

  it('keeps overview operations to Content, Learners and Activity', () => {
    const code = source('src/app/admin/index.tsx');

    expect(code).toContain('/admin/content');
    expect(code).toContain('/admin/learners');
    expect(code).toContain('/admin/activity');
    expect(code).toContain('LAST 6');
    expect(code).toContain('statGridColumns');
    expect(code).not.toContain("router.push('/admin/users')");
  });

  it('uses the real leaderboard hook with both periods', () => {
    const code = source('src/app/admin/leaderboard.tsx');
    expect(code).toContain('useLeaderboard');
    expect(code).toContain("value: 'weekly'");
    expect(code).toContain("value: 'all_time'");
    expect(code).toContain('leaderboardPodiumColumns');
  });

  it('uses the real audit hook for the activity feed', () => {
    const code = source('src/app/admin/activity.tsx');
    expect(code).toContain('useAdminAuditLog');
    expect(code).toContain('relativeTime');
  });
});
