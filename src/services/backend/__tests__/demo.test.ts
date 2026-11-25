import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { env } from '@/services/env';

import { seedExercises, seedQuizQuestions } from '@/data/seed';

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

async function signUpFresh(backend: Backend, suffix: string) {
  return backend.auth.signUp({
    displayName: 'Test User',
    email: `${suffix}@example.com`,
    password: 'TestPassword123!',
  });
}

function answersFor(quizId: string, correct: boolean) {
  return seedQuizQuestions
    .filter((question) => question.quizId === quizId)
    .map((question) => ({
      questionId: question.id,
      answer: correct ? question.correctAnswer : '__definitely_wrong__',
    }));
}

describe('demo backend', () => {
  beforeEach(async () => {
    await resetDemoBackend();
  });

  describe('auth', () => {
    it('signs in the seeded student', async () => {
      const session = await signInSeeded(makeBackend());
      expect(session.profile.displayName).toBe('Maya Chen');
      expect(session.profile.xp).toBe(1250);
      expect(session.profile.level).toBe(3);
      expect(session.profile.streakCurrent).toBe(7);
      expect(session.profile.interests.length).toBeGreaterThan(0);
    });

    it('rejects a wrong password', async () => {
      const backend = makeBackend();
      await expect(
        backend.auth.signIn({ email: DEMO_EMAIL, password: 'wrong-password' }),
      ).rejects.toThrow('Incorrect email or password.');
    });

    it('enforces the 12-character password minimum on sign-up', async () => {
      const backend = makeBackend();
      await expect(
        backend.auth.signUp({
          displayName: 'Short Pass',
          email: 'short@example.com',
          password: 'short',
        }),
      ).rejects.toThrow('Use at least 12 characters');
    });

    it('starts new accounts with no interests so onboarding is pending', async () => {
      const backend = makeBackend();
      const session = await signUpFresh(backend, 'new-student');
      expect(session.profile.interests).toEqual([]);
      expect(session.profile.xp).toBe(0);

      const updated = await backend.auth.updateProfile({
        skillLevel: 'intermediate',
        interests: ['Privacy'],
      });
      expect(updated.skillLevel).toBe('intermediate');
      expect(updated.interests).toEqual(['Privacy']);
    });

    it('clears the session on sign-out', async () => {
      const backend = makeBackend();
      await signInSeeded(backend);
      await backend.auth.signOut();
      await expect(backend.auth.getSession()).resolves.toBeNull();
    });

    it('requires a session for progress reads', async () => {
      const backend = makeBackend();
      await expect(backend.content.listPaths()).rejects.toThrow('Please sign in');
    });
  });

  describe('content and progression', () => {
    it('locks later modules and lessons for a new student', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'locked');

      const modules = await backend.content.listModules('path-everyday-safety');
      expect(modules[0]?.isLocked).toBe(false);
      expect(modules[1]?.isLocked).toBe(true);

      const lessons = await backend.content.listLessons(modules[0]!.id);
      expect(lessons[0]?.isLocked).toBe(false);
      expect(lessons[1]?.isLocked).toBe(true);
    });

    it('awards lesson XP once and unlocks the next lesson', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'lesson');

      const first = await backend.content.completeLesson('les-phish-1');
      expect(first.xpAwarded).toBeGreaterThan(0);

      const second = await backend.content.completeLesson('les-phish-1');
      expect(second.xpAwarded).toBe(0);

      const lessons = await backend.content.listLessons('mod-phishing');
      expect(lessons[0]?.isCompleted).toBe(true);
      expect(lessons[1]?.isLocked).toBe(false);

      const profile = await backend.gamification.getProfile();
      expect(profile.xp).toBe(first.xpAwarded);
      expect(profile.streakCurrent).toBe(1);
    });

    it('refuses to complete a locked lesson', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'skip');
      await expect(backend.content.completeLesson('les-phish-3')).rejects.toThrow('unlock this one');
    });

    it('does not double-award XP or streak for a completed lesson', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'idem-xp');

      const first = await backend.content.completeLesson('les-phish-1');
      const beforeRepeat = await backend.gamification.getProfile();
      const second = await backend.content.completeLesson('les-phish-1');

      expect(first.xpAwarded).toBeGreaterThan(0);
      expect(second.xpAwarded).toBe(0);
      const afterRepeat = await backend.gamification.getProfile();
      expect(afterRepeat.xp).toBe(beforeRepeat.xp);
      expect(afterRepeat.streakCurrent).toBe(beforeRepeat.streakCurrent);
    });

    it('grants the module master badge once a module is fully complete', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'module-master');

      for (const lessonId of ['les-phish-1', 'les-phish-2', 'les-phish-3']) {
        await backend.content.completeLesson(lessonId);
      }

      const badges = await backend.gamification.listBadges();
      expect(badges.find((badge) => badge.id === 'badge-module-master')?.earnedAt).not.toBeNull();
    });
  });

  describe('quizzes', () => {
    it('fails a quiz with wrong answers and awards nothing', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'quiz-fail');

      const attempt = await backend.quizzes.startAttempt('quiz-phishing');
      const result = await backend.quizzes.submitAttempt(
        attempt.id,
        answersFor('quiz-phishing', false),
      );

      expect(result.attempt.passed).toBe(false);
      expect(result.attempt.score).toBe(0);
      expect(result.xpAwarded).toBe(0);
    });

    it('passes a quiz, awards XP once and never leaks answers', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'quiz-pass');

      const questions = await backend.quizzes.getQuestions('quiz-phishing');
      expect(questions).toHaveLength(10);
      expect(questions[0]).not.toHaveProperty('correctAnswer');
      expect(questions[0]).not.toHaveProperty('explanation');

      const first = await backend.quizzes.startAttempt('quiz-phishing');
      const passed = await backend.quizzes.submitAttempt(
        first.id,
        answersFor('quiz-phishing', true),
      );
      expect(passed.attempt.passed).toBe(true);
      expect(passed.attempt.score).toBe(passed.attempt.maxScore);
      expect(passed.xpAwarded).toBeGreaterThan(0);

      const second = await backend.quizzes.startAttempt('quiz-phishing');
      const retried = await backend.quizzes.submitAttempt(
        second.id,
        answersFor('quiz-phishing', true),
      );
      expect(retried.attempt.passed).toBe(true);
      expect(retried.xpAwarded).toBe(0);
    });

    it('rejects a second submission of the same attempt', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'quiz-double');

      const attempt = await backend.quizzes.startAttempt('quiz-phishing');
      await backend.quizzes.submitAttempt(attempt.id, answersFor('quiz-phishing', true));
      await expect(
        backend.quizzes.submitAttempt(attempt.id, answersFor('quiz-phishing', true)),
      ).rejects.toThrow('already submitted');
    });

    it('grades one answer for instant feedback without completing the attempt', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'quiz-check');

      const attempt = await backend.quizzes.startAttempt('quiz-phishing');
      const question = seedQuizQuestions.find((entry) => entry.id === 'q-phish-1')!;

      const right = await backend.quizzes.checkAnswer(
        attempt.id,
        question.id,
        question.correctAnswer,
      );
      expect(right.correct).toBe(true);
      expect(right.explanation).toBe(question.explanation);
      expect(right).not.toHaveProperty('correctAnswer');

      const wrong = await backend.quizzes.checkAnswer(attempt.id, question.id, 'A polite greeting');
      expect(wrong.correct).toBe(false);

      // Checking answers never completes the attempt, so the final submit still works.
      const result = await backend.quizzes.submitAttempt(
        attempt.id,
        answersFor('quiz-phishing', true),
      );
      expect(result.attempt.passed).toBe(true);
      expect(result.correctByQuestion['q-phish-1']).toBe(true);
      expect(result.correctByQuestion['q-phish-2']).toBe(true);
    });

    it('refuses to grade answers for a submitted attempt', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'quiz-check-done');

      const attempt = await backend.quizzes.startAttempt('quiz-phishing');
      await backend.quizzes.submitAttempt(attempt.id, answersFor('quiz-phishing', true));

      await expect(
        backend.quizzes.checkAnswer(attempt.id, 'q-phish-1', true),
      ).rejects.toThrow('already submitted');
    });

    it('fails a timed quiz submitted after its limit, even with perfect answers', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'quiz-expired');

      const attempt = await backend.quizzes.startAttempt('quiz-everyday');
      try {
        jest.useFakeTimers({ now: Date.now() + 301_000 });
        const result = await backend.quizzes.submitAttempt(
          attempt.id,
          answersFor('quiz-everyday', true),
        );
        expect(result.attempt.passed).toBe(false);
        expect(result.attempt.score).toBe(result.attempt.maxScore);
        expect(result.xpAwarded).toBe(0);
      } finally {
        jest.useRealTimers();
      }
    });

    it('fails a timed quiz submitted inside its limit', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'quiz-in-time');

      const attempt = await backend.quizzes.startAttempt('quiz-everyday');
      const result = await backend.quizzes.submitAttempt(
        attempt.id,
        answersFor('quiz-everyday', true),
      );
      expect(result.attempt.passed).toBe(true);
      expect(result.xpAwarded).toBe(150);
    });
  });

  describe('challenges', () => {
    it('rejects a wrong flag and awards a correct one once', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'flag');

      const wrong = await backend.challenges.submitFlag('chal-web-padlock', 'maybe');
      expect(wrong.correct).toBe(false);
      expect(wrong.xpAwarded).toBe(0);

      const right = await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');
      expect(right.correct).toBe(true);
      expect(right.xpAwarded).toBe(90);

      const again = await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');
      expect(again.correct).toBe(true);
      expect(again.xpAwarded).toBe(0);
    });

    it('grants the first catch badge when a challenge is solved', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'first-catch');

      await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');

      const badges = await backend.gamification.listBadges();
      expect(badges.find((badge) => badge.id === 'badge-first-catch')?.earnedAt).not.toBeNull();
    });

    it('charges for a hint only once', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'hint');
      await backend.content.completeLesson('les-phish-1');

      const before = await backend.gamification.getProfile();
      const first = await backend.challenges.revealHint('chal-web-padlock', 'hint-padlock-1');
      expect(first.pointsSpent).toBe(10);

      const after = await backend.gamification.getProfile();
      expect(after.xp).toBe(before.xp - 10);

      const second = await backend.challenges.revealHint('chal-web-padlock', 'hint-padlock-1');
      expect(second.pointsSpent).toBe(0);
      expect((await backend.gamification.getProfile()).xp).toBe(after.xp);
    });

    it('withholds unrevealed hint text and releases it after payment', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'hint-text');

      const list = await backend.challenges.listChallenges();
      const padlock = list.find((challenge) => challenge.id === 'chal-web-padlock');
      expect(padlock?.hints[0]).toMatchObject({ isRevealed: false, text: '' });
      expect(padlock?.hints[1]).toMatchObject({ isRevealed: false, text: '' });

      const detail = await backend.challenges.getChallenge('chal-web-padlock');
      expect(detail?.payload.type).toBe('text');
      expect(detail?.hints.every((hint) => hint.text === '')).toBe(true);

      // Hints cost XP, and XP never goes below zero, so earn some first.
      await backend.content.completeLesson('les-phish-1');
      const reveal = await backend.challenges.revealHint('chal-web-padlock', 'hint-padlock-1');
      expect(reveal.hint.text.length).toBeGreaterThan(0);

      const after = await backend.challenges.getChallenge('chal-web-padlock');
      expect(after?.hints[0]).toMatchObject({
        isRevealed: true,
        text: reveal.hint.text,
      });
      expect(after?.hints[1]).toMatchObject({ isRevealed: false, text: '' });
    });

    it('marks a solved challenge in the catalog and returns the payload', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'catalog');

      const before = await backend.challenges.listChallenges();
      expect(before.find((challenge) => challenge.id === 'chal-web-padlock')?.isSolved).toBe(false);

      await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');

      const after = await backend.challenges.listChallenges();
      expect(after.find((challenge) => challenge.id === 'chal-web-padlock')?.isSolved).toBe(true);
      expect(await backend.challenges.getChallenge('missing-challenge')).toBeNull();
    });
  });

  describe('exercises', () => {
    it('fails forbidden patterns and awards XP once for a valid solution', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'exercise');

      const forbidden = await backend.exercises.submitExercise(
        'ex-url-safety',
        'function isSafeUrl(url) { return url.startsWith("http://"); }',
        0,
      );
      expect(forbidden.passed).toBe(false);

      const valid = 'function isSafeUrl(url) { return url.startsWith("https://"); }';
      const first = await backend.exercises.submitExercise('ex-url-safety', valid, 0);
      expect(first.passed).toBe(true);
      expect(first.xpAwarded).toBe(80);

      const again = await backend.exercises.submitExercise('ex-url-safety', valid, 0);
      expect(again.passed).toBe(true);
      expect(again.xpAwarded).toBe(0);
    });

    it('lists exercises for a module and reports completion', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'exercise-list');

      const before = await backend.exercises.listExercises('mod-browsing');
      expect(before).toHaveLength(1);
      expect(before[0]?.id).toBe('ex-url-safety');
      expect(before[0]?.isCompleted).toBe(false);

      const otherModule = await backend.exercises.listExercises('mod-phishing');
      expect(otherModule.map((exercise) => exercise.id)).toEqual(['ex-sender-domain']);

      await backend.exercises.submitExercise(
        'ex-url-safety',
        'function isSafeUrl(url) { return url.startsWith("https://"); }',
        0,
      );

      const after = await backend.exercises.getExercise('ex-url-safety');
      expect(after?.isCompleted).toBe(true);
      expect((await backend.exercises.listExercises('mod-browsing'))[0]?.isCompleted).toBe(true);
    });

    it('awards the no-hint bonus only when no hint was opened', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'exercise-bonus');

      const hinted = await backend.exercises.submitExercise(
        'ex-pass-length',
        'function isStrongPassword(value) { return value.length >= 12; }',
        1,
      );
      expect(hinted.passed).toBe(true);
      expect(hinted.xpAwarded).toBe(60);

      const noHint = await backend.exercises.submitExercise(
        'ex-sender-domain',
        'function senderDomain(address) { return address.split("@")[1]; }',
        0,
      );
      expect(noHint.passed).toBe(true);
      expect(noHint.xpAwarded).toBe(80);
    });

    it('awards programming badges from solved programming problems', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'programming-badges');
      for (const language of ['java', 'python', 'css', 'html']) {
        await backend.content.completeLesson(`les-prog-${language}`);
      }

      const first = await backend.exercises.submitExercise('ex-prog-java-fill', 'int', 0);
      expect(first.passed).toBe(true);
      expect(first.xpAwarded).toBe(80);
      expect(
        (await backend.gamification.listBadges()).find(
          (badge) => badge.id === 'badge-code-starter',
        )?.earnedAt,
      ).not.toBeNull();

      const fixBugs = seedExercises
        .filter((exercise) => exercise.kind === 'fix-the-bug')
        .slice(0, 5);
      expect(fixBugs).toHaveLength(5);
      for (const exercise of fixBugs) {
        const result = await backend.exercises.submitExercise(
          exercise.id,
          exercise.solution,
          0,
        );
        expect(result.passed).toBe(true);
      }

      expect(
        (await backend.gamification.listBadges()).find(
          (badge) => badge.id === 'badge-bug-squasher',
        )?.earnedAt,
      ).not.toBeNull();
    });
  });

  describe('gamification', () => {
    it('ranks the signed-in student on the leaderboard', async () => {
      const backend = makeBackend();
      await signInSeeded(backend);

      const board = await backend.gamification.getLeaderboard('all_time');
      const me = board.entries.find((entry) => entry.isCurrentUser);
      expect(me).toBeDefined();
      expect(me?.rank).toBe(board.currentUserRank);
      expect(board.entries[0]!.xp).toBeGreaterThanOrEqual(board.entries.at(-1)!.xp);
    });

    it('rejects duplicate usernames regardless of case', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'duplicate-user');

      await expect(backend.gamification.setNickname('mayachen')).rejects.toThrow(
        'Username is already taken.',
      );
    });

    it('reports seeded badges as earned and the rest as locked', async () => {
      const backend = makeBackend();
      await signInSeeded(backend);

      const badges = await backend.gamification.listBadges();
      const earned = badges.filter((badge) => badge.earnedAt !== null).map((badge) => badge.id);
      expect(earned).toContain('badge-first-lesson');
      expect(earned).toContain('badge-phish-spotter');
      expect(badges.length).toBeGreaterThan(earned.length);
    });

    it('derives the weekly board from recent XP events, not lifetime XP', async () => {
      const backend = makeBackend();
      await signInSeeded(backend);

      const weekly = await backend.gamification.getLeaderboard('weekly');
      const allTime = await backend.gamification.getLeaderboard('all_time');
      const weeklyMe = weekly.entries.find((entry) => entry.isCurrentUser);
      const allTimeMe = allTime.entries.find((entry) => entry.isCurrentUser);

      expect(weeklyMe?.xp).toBe(420);
      expect(allTimeMe?.xp).toBe(1250);

      await backend.content.completeLesson('les-phish-3');
      const weeklyAfter = await backend.gamification.getLeaderboard('weekly');
      const allTimeAfter = await backend.gamification.getLeaderboard('all_time');
      expect(weeklyAfter.entries.find((entry) => entry.isCurrentUser)?.xp).toBe(470);
      expect(allTimeAfter.entries.find((entry) => entry.isCurrentUser)?.xp).toBe(1300);
    });

    it('exposes only public leaderboard fields', async () => {
      const backend = makeBackend();
      await signInSeeded(backend);

      const board = await backend.gamification.getLeaderboard('weekly');
      expect(Object.keys(board.entries[0]!).sort()).toEqual(
        ['displayName', 'initials', 'isCurrentUser', 'rank', 'xp'].sort(),
      );
    });

    it('summarises the seeded streak for the device timezone', async () => {
      const backend = makeBackend();
      await signInSeeded(backend);

      const streak = await backend.gamification.getStreak();
      expect(streak.streakCurrent).toBe(7);
      expect(streak.weekDays).toHaveLength(7);
      expect(streak.weekDays.map((day) => day.label)).toEqual([
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
        'Sun',
      ]);
      expect(streak.milestones.filter((milestone) => milestone.earned).map((m) => m.days)).toEqual([
        3, 7,
      ]);
      expect(streak.nextMilestone).toBe(14);
    });

    it('returns level-up fields from XP-earning actions', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'award-fields');

      const award = await backend.content.completeLesson('les-phish-1');
      expect(award).toMatchObject({
        xpAwarded: 40,
        xp: 40,
        level: 1,
        previousLevel: 1,
        leveledUp: false,
      });
    });
  });

  describe('challenge safety', () => {
    it('blocks a hint reveal that would push XP below zero', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'hint-floor');

      await expect(
        backend.challenges.revealHint('chal-web-padlock', 'hint-padlock-1'),
      ).rejects.toThrow('You need at least 10 XP');

      const profile = await backend.gamification.getProfile();
      expect(profile.xp).toBe(0);
      const detail = await backend.challenges.getChallenge('chal-web-padlock');
      expect(detail?.hints.every((hint) => hint.isRevealed === false)).toBe(true);
    });

    it('throttles after five wrong flags and releases the cooldown', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'throttle');
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);

      try {
        for (let index = 0; index < 5; index += 1) {
          const wrong = await backend.challenges.submitFlag('chal-web-padlock', 'wrong');
          expect(wrong.correct).toBe(false);
          expect(wrong.throttled).toBeFalsy();
        }

        const throttled = await backend.challenges.submitFlag('chal-web-padlock', 'no');
        expect(throttled.correct).toBe(false);
        expect(throttled.throttled).toBe(true);
        expect(throttled.retryAfterSeconds).toBeGreaterThan(0);
        expect(throttled.retryAfterSeconds).toBeLessThanOrEqual(30);

        nowSpy.mockReturnValue(1_800_000_031_000);
        const solved = await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');
        expect(solved.correct).toBe(true);
        expect(solved.xpAwarded).toBe(90);
      } finally {
        nowSpy.mockRestore();
      }
    });

    it('only reveals the explanation after the challenge is solved', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'explain');

      const before = await backend.challenges.getChallenge('chal-phish-invoice');
      expect(before?.explanation).toBeNull();

      const result = await backend.challenges.submitFlag('chal-phish-invoice', 'acme-invoices.co');
      expect(result.correct).toBe(true);
      expect(result.explanation).toBeTruthy();

      const after = await backend.challenges.getChallenge('chal-phish-invoice');
      expect(after?.explanation).toBe(result.explanation);
    });

    it('never awards the same badge twice', async () => {
      const backend = makeBackend();
      await signUpFresh(backend, 'badge-once');

      await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');
      await backend.challenges.submitFlag('chal-phish-invoice', 'acme-invoices.co');

      const badges = await backend.gamification.listBadges();
      expect(badges.filter((badge) => badge.id === 'badge-first-catch')).toHaveLength(1);
      expect(badges.find((badge) => badge.id === 'badge-first-catch')?.earnedAt).not.toBeNull();
    });
  });

  describe('demo end-to-end walkthrough', () => {
    it('runs the full demo DoD journey and checks progression, badges, streak and leaderboard', async () => {
      const backend = makeBackend();

      // Sign up and finish onboarding.
      const session = await backend.auth.signUp({
        displayName: 'DoD Learner',
        email: 'dod-learner@example.com',
        password: 'DoDWalkthrough1!',
      });
      expect(session.profile.interests).toEqual([]);
      const onboarded = await backend.auth.updateProfile({
        skillLevel: 'beginner',
        interests: ['Privacy'],
      });
      expect(onboarded.interests).toEqual(['Privacy']);

      // Complete a lesson.
      const lesson = await backend.content.completeLesson('les-phish-1');
      expect(lesson.xpAwarded).toBeGreaterThan(0);

      // Pass a quiz.
      const attempt = await backend.quizzes.startAttempt('quiz-phishing');
      const quiz = await backend.quizzes.submitAttempt(attempt.id, answersFor('quiz-phishing', true));
      expect(quiz.attempt.passed).toBe(true);
      expect(quiz.xpAwarded).toBeGreaterThan(0);

      // Solve a coding exercise.
      const exercise = await backend.exercises.submitExercise(
        'ex-url-safety',
        'function isSafeUrl(url) { return url.startsWith("https://"); }',
        0,
      );
      expect(exercise.passed).toBe(true);

      // Solve a challenge.
      const flag = await backend.challenges.submitFlag('chal-web-padlock', 'tf-false');
      expect(flag.correct).toBe(true);

      // XP, badges, streak and leaderboard all reflect the journey.
      const profile = await backend.gamification.getProfile();
      expect(profile.xp).toBeGreaterThan(0);

      const badges = await backend.gamification.listBadges();
      expect(badges.find((badge) => badge.id === 'badge-first-lesson')?.earnedAt).not.toBeNull();
      expect(badges.find((badge) => badge.id === 'badge-first-catch')?.earnedAt).not.toBeNull();

      const streak = await backend.gamification.getStreak();
      expect(streak.streakCurrent).toBe(1);

      const board = await backend.gamification.getLeaderboard('all_time');
      const me = board.entries.find((entry) => entry.isCurrentUser);
      expect(me).toBeDefined();
      expect(me?.xp).toBe(profile.xp);
      expect(me?.rank).toBe(board.currentUserRank);
    });
  });
});
