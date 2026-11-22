import { beforeEach, describe, expect, it } from '@jest/globals';
import { env } from '@/services/env';

import { createDemoBackend, resetDemoBackend } from '../demo';
import type { Backend } from '../types';

const DEMO_EMAIL = env.demoEmail;
const DEMO_PASSWORD = env.demoPassword;

/**
 * End-to-end demo check for the admin suite: an admin creates and publishes a
 * lesson and a challenge, then a fresh learner sees them and solves the
 * challenge. Everything runs through the same `Backend` interface students use.
 */
describe('admin -> learner end-to-end (demo)', () => {
  let backend: Backend;

  beforeEach(async () => {
    await resetDemoBackend();
    backend = createDemoBackend();
    await backend.auth.signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  });

  it('publishes lesson and challenge content that a learner can find and solve', async () => {
    const lesson = await backend.admin.saveLesson({
      id: 'les-e2e-admin',
      moduleId: 'mod-phishing',
      slug: 'e2e-admin-lesson',
      title: 'E2E Admin Lesson',
      summary: 'Written by the admin suite',
      content: [{ type: 'paragraph', text: 'Check every sender address.' }],
      orderIndex: 50,
      estimatedMinutes: 4,
      xpReward: 40,
      published: true,
    });
    expect(lesson.published).toBe(true);

    await backend.admin.saveChallenge({
      id: 'chal-e2e-admin',
      slug: 'e2e-admin-challenge',
      title: 'E2E Admin Challenge',
      category: 'phishing',
      difficulty: 'beginner',
      points: 90,
      prompt: 'Enter the hostname from the evidence.',
      payload: { type: 'text', content: 'Link: https://e2e.example/login' },
      flag: 'e2e.example',
      acceptedFlags: ['https://e2e.example'],
      explanation: 'The hostname is e2e.example.',
      estimatedMinutes: 3,
      published: true,
    });

    // A draft stays hidden from learners.
    await backend.admin.saveLesson({
      id: 'les-e2e-draft',
      moduleId: 'mod-phishing',
      slug: 'e2e-draft-lesson',
      title: 'E2E Draft Lesson',
      summary: 'Not ready',
      content: [],
      orderIndex: 51,
      estimatedMinutes: 4,
      xpReward: 40,
      published: false,
    });

    await backend.auth.signOut();
    await backend.auth.signUp({
      email: 'e2e-learner@example.com',
      password: 'TestPassword123!',
      displayName: 'E2E Learner',
    });

    const lessons = await backend.content.listLessons('mod-phishing');
    expect(lessons.some((entry) => entry.id === 'les-e2e-admin')).toBe(true);
    expect(lessons.some((entry) => entry.id === 'les-e2e-draft')).toBe(false);

    const lessonView = await backend.content.getLesson('les-e2e-admin');
    expect(lessonView?.title).toBe('E2E Admin Lesson');

    const challenges = await backend.challenges.listChallenges();
    expect(challenges.some((entry) => entry.id === 'chal-e2e-admin')).toBe(true);

    const detail = await backend.challenges.getChallenge('chal-e2e-admin');
    expect(detail?.prompt).toBe('Enter the hostname from the evidence.');
    expect(detail?.explanation).toBeNull();

    const solved = await backend.challenges.submitFlag('chal-e2e-admin', 'e2e.example');
    expect(solved.correct).toBe(true);
    expect(solved.xpAwarded).toBe(90);

    const after = await backend.challenges.getChallenge('chal-e2e-admin');
    expect(after?.isSolved).toBe(true);
    expect(after?.explanation).toBe('The hostname is e2e.example.');
  });
});
