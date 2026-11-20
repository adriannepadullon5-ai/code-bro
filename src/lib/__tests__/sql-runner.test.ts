import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from '@jest/globals';

const runner = path.resolve(__dirname, '../../../supabase/tests/run-sql-tests.sh');

describe('supabase/tests/run-sql-tests.sh', () => {
  const text = fs.readFileSync(runner, 'utf8');

  it('uses the pinned PostgreSQL 18 binaries and a temporary socket under /tmp', () => {
    expect(text).toContain('/usr/lib/postgresql/18/bin');
    expect(text).toMatch(/mktemp -d \/tmp\/opencode\//);
    expect(text).toContain('PGHOST=');
  });

  it('stops and deletes the cluster through a trap without privileged commands', () => {
    expect(text).toContain('trap cleanup EXIT');
    expect(text).toContain('pg_ctl');
    expect(text).toContain('rm -rf');
    expect(text).not.toMatch(/\bsudo\b/);
    expect(text).not.toMatch(/\bsu\s/);
    expect(text).not.toMatch(/\bchmod\b/);
  });

  it('loads the migration chain twice and runs every SQL suite', () => {
    expect(text).toContain('m9_admin.sql');
    expect(text).toContain('m11_progress.sql');
    expect(text).toContain('m12_challenge_types.sql');
    expect(text).toContain('challenge_types.sql');
    expect(text).toContain('progress.sql');
    expect(text).toContain('ON_ERROR_STOP=1');
  });
});
