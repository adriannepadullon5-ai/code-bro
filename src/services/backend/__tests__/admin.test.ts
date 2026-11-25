import { beforeEach, describe, expect, it } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { env } from '@/services/env';

import { createDemoBackend, resetDemoBackend } from '../demo';
import type { Backend } from '../types';

const DEMO_EMAIL = env.demoEmail;
const DEMO_PASSWORD = env.demoPassword;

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

  it('changes the content version after an admin content write', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    const before = await backend.content.getVersion();
    await backend.admin.setPublished('module', 'mod-phishing', false);
    const after = await backend.content.getVersion();

    expect(after).not.toBe(before);
  });

  it('denies every admin read and write to a non-admin account', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);
    await backend.auth.signOut();
    await backend.auth.signUp({
      email: 'learner@example.com',
      password: 'TestPassword123!',
      displayName: 'Learner One',
    });

    await expect(backend.admin.getDashboardStats()).rejects.toThrow('Admin access required.');
    await expect(backend.admin.getAuditLog(5)).rejects.toThrow('Admin access required.');
    await expect(backend.admin.listContent('lesson')).rejects.toThrow('Admin access required.');
    await expect(backend.admin.listUsers('Maya')).rejects.toThrow('Admin access required.');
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
    await expect(backend.admin.deleteUser('demo-maya')).rejects.toThrow(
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
    expect(audit[0]?.action).toBe('content_created');
    expect(audit[0]?.entity).toBe('lesson');
    expect(audit[0]?.entityId).toBe('les-m9-admin-1');

    // Drafts stay invisible to learners.
    const draft = await backend.content.getLesson('les-m9-admin-1');
    expect(draft).toBeNull();
  });

  it('lists learners with progress and surfaces open deletion requests', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    const all = await backend.admin.listUsers();
    const maya = all.find((row) => row.displayName === 'Maya Chen');
    expect(maya).toBeDefined();
    expect(maya?.isAdmin).toBe(true);
    expect(maya?.lessonsCompleted).toBeGreaterThan(0);
    expect(maya?.lessonsTotal).toBeGreaterThanOrEqual(maya?.lessonsCompleted ?? 0);
    expect(maya?.joinedAt).toBeTruthy();

    const search = await backend.admin.listUsers('maya');
    expect(search.map((row) => row.displayName)).toEqual(['Maya Chen']);
    await expect(backend.admin.listUsers('nobody')).resolves.toEqual([]);

    await backend.auth.requestAccountDeletion();
    const pending = await backend.admin.listUsers();
    expect(pending[0]?.displayName).toBe('Maya Chen');
    expect(pending[0]?.deletionRequestedAt).toBeTruthy();

    await backend.admin.handleDeletionRequest('demo-maya');
    const handled = await backend.admin.listUsers();
    expect(handled[0]?.deletionRequestedAt).toBeNull();
  });

  it('handles a deletion request through the admin interface and records the audit entry', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);
    await backend.auth.requestAccountDeletion();

    await backend.admin.handleDeletionRequest('demo-maya');

    const stats = await backend.admin.getDashboardStats();
    expect(stats.pendingReviews).toBe(0);

    const audit = await backend.admin.getAuditLog(20);
    expect(audit[0]?.action).toBe('deletion_request_handled');
    expect(audit[0]?.entity).toBe('profile');
  });

  it('deletes a non-admin account and its progress through the admin interface', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);
    const learner = await backend.auth.signUp({
      email: 'delete-me@example.com',
      password: 'TestPassword123!',
      displayName: 'Delete Me',
    });
    await backend.auth.signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });

    const before = await backend.admin.listUsers('Delete Me');
    expect(before.map((row) => row.id)).toEqual([learner.profile.id]);

    await backend.admin.deleteUser(learner.profile.id);

    await expect(backend.admin.listUsers('Delete Me')).resolves.toEqual([]);
    const audit = await backend.admin.getAuditLog(20);
    expect(audit[0]?.action).toBe('user_deleted');
    expect(audit[0]?.entity).toBe('profile');
    expect(audit[0]?.entityId).toBe(learner.profile.id);
  });

  it('refuses to delete the signed-in admin', async () => {
    const backend = makeBackend();
    const session = await signInSeeded(backend);

    await expect(backend.admin.deleteUser(session.profile.id)).rejects.toThrow('own account');
    await expect(
      backend.admin.listUsers(session.profile.displayName),
    ).resolves.toHaveLength(1);
  });

  it('refuses to delete another admin account', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);
    const raw = await AsyncStorage.getItem('codebro.demo.state.v1');
    const state = JSON.parse(raw!) as {
      users: Record<string, { profile: { id: string; email: string; displayName: string; isAdmin: boolean }; password: string }>;
      progress: Record<string, unknown>;
    };
    const seeded = Object.values(state.users)[0]!;
    state.users['other-admin@example.com'] = {
      ...seeded,
      profile: {
        ...seeded.profile,
        id: 'demo-other-admin',
        email: 'other-admin@example.com',
        displayName: 'Other Admin',
        isAdmin: true,
      },
    };
    state.progress['other-admin@example.com'] = {};

    await resetDemoBackend();
    await AsyncStorage.setItem('codebro.demo.state.v1', JSON.stringify(state));

    const reloaded = makeBackend();
    await signInSeeded(reloaded);
    await expect(reloaded.admin.deleteUser('demo-other-admin')).rejects.toThrow(
      'Admin accounts cannot be deleted here.',
    );
  });

  it('rejects a module that reuses an order slot in the same path', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    const created = await backend.admin.saveModule({
      id: 'mod-m9-admin',
      pathId: 'path-everyday-safety',
      slug: 'm9-admin-module',
      title: 'M9 Admin Module',
      description: 'Created by the suite',
      icon: 'book-open',
      orderIndex: 3,
      xpReward: 150,
      published: true,
    });
    expect(created.status).toBe('published');

    await expect(
      backend.admin.saveModule({
        id: 'mod-m9-dup',
        pathId: 'path-everyday-safety',
        slug: 'm9-dup-module',
        title: 'M9 Duplicate Module',
        description: 'Duplicate order',
        icon: 'book-open',
        orderIndex: 3,
        xpReward: 150,
        published: true,
      }),
    ).rejects.toThrow('already uses order 3');
  });

  it('keeps quiz answers out of student reads and requires a question before publishing', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    await backend.admin.saveQuiz({
      id: 'quiz-m9-admin',
      moduleId: 'mod-phishing',
      pathId: null,
      slug: 'm9-admin-quiz',
      title: 'M9 Admin Quiz',
      description: 'Created by the suite',
      kind: 'module',
      timeLimitSeconds: null,
      passScore: 70,
      xpReward: 100,
      published: false,
    });

    await expect(
      backend.admin.saveQuiz({
        id: 'quiz-m9-admin',
        moduleId: 'mod-phishing',
        pathId: null,
        slug: 'm9-admin-quiz',
        title: 'M9 Admin Quiz',
        description: 'Created by the suite',
        kind: 'module',
        timeLimitSeconds: null,
        passScore: 70,
        xpReward: 100,
        published: true,
      }),
    ).rejects.toThrow('at least one question');

    await expect(
      backend.admin.saveQuizQuestion({
        id: 'q-m9-bad',
        quizId: 'quiz-m9-admin',
        type: 'multiple_choice',
        prompt: 'Bad answer',
        codeSnippet: null,
        options: ['A', 'B'],
        points: 10,
        correctAnswer: 'C',
        acceptedAnswers: null,
        explanation: '',
      }),
    ).rejects.toThrow('match one of the options');

    await backend.admin.saveQuizQuestion({
      id: 'q-m9-admin',
      quizId: 'quiz-m9-admin',
      type: 'multiple_choice',
      prompt: 'Pick the safe habit.',
      codeSnippet: null,
      options: ['Reuse passwords', 'Use a password manager'],
      points: 10,
      correctAnswer: 'Use a password manager',
      acceptedAnswers: null,
      explanation: 'Managers keep unique passwords.',
    });

    const adminQuestions = await backend.admin.getQuizQuestions('quiz-m9-admin');
    expect(adminQuestions).toHaveLength(1);
    expect(adminQuestions[0]?.correctAnswer).toBe('Use a password manager');

    const published = await backend.admin.saveQuiz({
      id: 'quiz-m9-admin',
      moduleId: 'mod-phishing',
      pathId: null,
      slug: 'm9-admin-quiz',
      title: 'M9 Admin Quiz',
      description: 'Created by the suite',
      kind: 'module',
      timeLimitSeconds: null,
      passScore: 70,
      xpReward: 100,
      published: true,
    });
    expect(published.status).toBe('published');

    const studentQuestions = await backend.quizzes.getQuestions('quiz-m9-admin');
    expect(studentQuestions).toHaveLength(1);
    expect(studentQuestions[0]).not.toHaveProperty('correctAnswer');
  });

  it('hashes challenge flags, never returns them, and lets a student solve', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    await backend.admin.saveChallenge({
      id: 'chal-m9-admin',
      slug: 'm9-admin-challenge',
      title: 'M9 Admin Challenge',
      category: 'phishing',
      difficulty: 'beginner',
      points: 100,
      prompt: 'Enter the flag exactly.',
      payload: { type: 'text', content: 'Inspect the header carefully.' },
      flag: 'm9-secret',
      acceptedFlags: ['m9-secret', 'm9 secret'],
      explanation: 'Because the suite says so.',
      estimatedMinutes: 3,
      published: true,
    });

    const listed = await backend.admin.listContent('challenge');
    const item = listed.find((entry) => entry.contentId === 'chal-m9-admin');
    expect(item).toBeDefined();
    const serialized = JSON.stringify(item?.jsonbData);
    expect(serialized).not.toContain('m9-secret');
    expect(serialized).not.toContain('flagHash');
    expect(serialized).not.toContain('acceptedFlagHashes');

    const audit = await backend.admin.getAuditLog(20);
    expect(JSON.stringify(audit)).not.toContain('m9-secret');

    await expect(
      backend.admin.saveChallenge({
        id: 'chal-m9-noflag',
        slug: 'm9-noflag',
        title: 'M9 No Flag',
        category: 'phishing',
        difficulty: 'beginner',
        points: 100,
        prompt: 'No flag.',
        payload: { type: 'text', content: 'none' },
        flag: '',
        acceptedFlags: [],
        explanation: '',
        estimatedMinutes: 3,
        published: true,
      }),
    ).rejects.toThrow('at least one accepted flag');

    const wrong = await backend.challenges.submitFlag('chal-m9-admin', 'not it');
    expect(wrong.correct).toBe(false);

    const right = await backend.challenges.submitFlag('chal-m9-admin', '  M9   Secret ');
    expect(right.correct).toBe(true);
    expect(right.xpAwarded).toBe(100);
  });

  it('creates exercises and badges and toggles publish state', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    const exercise = await backend.admin.saveExercise({
      id: 'ex-m9-admin',
      moduleId: 'mod-phishing',
      slug: 'm9-admin-exercise',
      title: 'M9 Admin Exercise',
      language: 'javascript',
      prompt: 'Write a check.',
      starterCode: 'const ok = true;',
      hints: ['Keep it simple'],
      xpReward: 60,
      published: false,
    });
    expect(exercise.status).toBe('draft');

    const badge = await backend.admin.saveBadge({
      id: 'badge-m9-admin',
      slug: 'm9-admin-badge',
      title: 'M9 Admin Badge',
      description: 'Created by the suite',
      icon: 'award',
      published: true,
    });
    expect(badge.status).toBe('published');

    const unpublished = await backend.admin.setPublished('exercise', 'ex-m9-admin', true);
    expect(unpublished.status).toBe('published');

    const audit = await backend.admin.getAuditLog(20);
    expect(audit[0]?.action).toBe('content_published');
    expect(audit[0]?.entity).toBe('exercise');

    const learnerView = await backend.exercises.getExercise('ex-m9-admin');
    expect(learnerView?.title).toBe('M9 Admin Exercise');
  });

  it('preserves exercise kind and solution when the admin form omits them', async () => {
    const backend = makeBackend();
    await signInSeeded(backend);

    await backend.admin.saveExercise({
      id: 'ex-admin-preserve',
      moduleId: 'mod-phishing',
      slug: 'admin-preserve',
      title: 'Original title',
      language: 'java',
      kind: 'fill-in-the-blank',
      prompt: 'Fill the blank with int.',
      starterCode: '____ age = 12;',
      solution: 'int',
      hints: [],
      xpReward: 60,
      published: true,
    });

    await backend.admin.saveExercise({
      id: 'ex-admin-preserve',
      moduleId: 'mod-phishing',
      slug: 'admin-preserve',
      title: 'Edited title',
      language: 'java',
      prompt: 'Fill the blank with int.',
      starterCode: '____ age = 12;',
      hints: [],
      xpReward: 60,
      published: true,
    });

    const saved = await backend.exercises.getExercise('ex-admin-preserve');
    expect(saved?.title).toBe('Edited title');
    expect(saved?.kind).toBe('fill-in-the-blank');
    expect(saved?.solution).toBe('int');
  });
});
