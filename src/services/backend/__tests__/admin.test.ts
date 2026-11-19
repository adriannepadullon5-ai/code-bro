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

  it('signs the seeded demo account in as an admin', async () => {
    const backend = makeBackend();
    const session = await signInSeeded(backend);
    expect(session.profile.isAdmin).toBe(true);
  });

  it('denies every admin read and write to a non-admin account', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);
    await backend.auth.signOut();
    await backend.auth.signUp({
      email: 'learner@example.com',
      password: 'CodeBro!2026',
      displayName: 'Learner One',
    });

    await expect(backend.admin.getDashboardStats()).rejects.toThrow('Admin access required.');
    await expect(backend.admin.getAuditLog(5)).rejects.toThrow('Admin access required.');
    await expect(backend.admin.listContent('lesson')).rejects.toThrow('Admin access required.');
    await expect(
      backend.admin.saveLesson({
        id: 'les-denied',
        moduleId: 'mod-phishing',
        slug: 'denied',
        title: 'Denied',
        summary: '',
        content: [],
        orderIndex: 1,
        estimatedMinutes: 5,
        xpReward: 10,
        published: false,
      }),
    ).rejects.toThrow('Admin access required.');
    await expect(backend.admin.handleDeletionRequest('demo-maya')).rejects.toThrow(
      'Admin access required.',
    );
  });

  it('lists every content entity and filters drafts', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    for (const entity of ['module', 'lesson', 'quiz', 'exercise', 'challenge', 'badge']) {
      const items = await backend.admin.listContent(entity);
      expect(items.length).toBeGreaterThan(0);
      expect(items.every((item) => item.entity === entity)).toBe(true);
      expect(items.every((item) => item.status === 'published')).toBe(true);
      expect(await backend.admin.listContent(entity, 'draft')).toEqual([]);
    }

    await expect(backend.admin.listContent('unknown')).rejects.toThrow('Unknown content entity');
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
