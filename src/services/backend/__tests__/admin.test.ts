import { beforeEach, describe, expect, it } from '@jest/globals';

import { createDemoBackend, resetDemoBackend } from '../demo';
import type { Backend } from '../types';

const DEMO_EMAIL = 'maya.chen@example.com';
const DEMO_PASSWORD = 'CodeBro!2026';

function makeBackend(): Backend {
  return createDemoBackend();
}

async function signInSeeded(backend: Backend) {
  return backend.auth.signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
}

describe('demo admin service', () => {
  beforeEach(async () => {
    await resetDemoBackend();
  });

  it('returns dashboard stats derived from the demo state', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    const stats = await backend.admin.getDashboardStats();
    expect(stats.totalUsers).toBeGreaterThan(0);
    expect(stats.totalLessons).toBeGreaterThan(0);
    expect(stats.totalQuizzes).toBeGreaterThan(0);
    expect(stats.totalChallenges).toBeGreaterThan(0);
    expect(stats.activeLearners).toBeGreaterThan(0);
    expect(stats.completionRatePct).toBeGreaterThanOrEqual(0);
    expect(stats.pendingReviews).toBeGreaterThanOrEqual(0);
  });

  it('saves a lesson through the admin interface and records the audit entry', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    const saved = await backend.admin.saveLesson({
      id: 'les-m9-admin-1',
      moduleId: 'mod-phishing',
      slug: 'm9-admin-lesson',
      title: 'M9 Admin Lesson',
      summary: 'Admin draft',
      content: [],
      orderIndex: 99,
      estimatedMinutes: 5,
      xpReward: 40,
      published: false,
    });

    expect(saved.id).toBe('les-m9-admin-1');
    expect(saved.moduleId).toBe('mod-phishing');
    expect(saved.published).toBe(false);

    const audit = await backend.admin.getAuditLog(20);
    expect(audit).toHaveLength(1);
    expect(audit[0]?.action).toBe('content_updated');
    expect(audit[0]?.entity).toBe('lesson');
    expect(audit[0]?.entityId).toBe('les-m9-admin-1');
  });

  it('handles a deletion request through the admin interface and records the audit entry', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    await backend.admin.handleDeletionRequest('demo-maya');

    const audit = await backend.admin.getAuditLog(20);
    expect(audit.length).toBeGreaterThan(0);
    expect(audit[audit.length - 1]?.action).toBe('deletion_request_handled');
    expect(audit[audit.length - 1]?.entity).toBe('profile');
  });
});
