import { beforeEach, describe, expect, it } from '@jest/globals';

import {
  buildProgrammingOverview,
  getProgrammingExerciseStatus,
  PROGRAMMING_LESSON_REQUIRED_CODE,
} from '@/lib/programming';

import { createDemoBackend, resetDemoBackend } from '../demo';
import type { Backend } from '../types';

function makeBackend(): Backend {
  return createDemoBackend();
}

async function signUpFresh(backend: Backend, suffix: string) {
  return backend.auth.signUp({
    displayName: 'Programming Tester',
    email: `${suffix}@example.com`,
    password: 'TestPassword123!',
  });
}

function javaExercise(id: string, isCompleted = false) {
  return {
    id,
    moduleId: 'mod-prog-java',
    slug: id,
    title: id,
    language: 'java' as const,
    kind: 'code' as const,
    prompt: 'Fill in the code.',
    starterCode: '',
    solution: '',
    hints: [],
    xpReward: 60,
    isCompleted,
  };
}

function javaLesson(isCompleted = false) {
  return {
    id: 'les-prog-java',
    moduleId: 'mod-prog-java',
    slug: 'java-basics-tutorial',
    title: 'Java in one lesson',
    summary: 'Java basics.',
    content: [],
    orderIndex: 1,
    estimatedMinutes: 6,
    xpReward: 40,
    isLocked: false,
    isCompleted,
  };
}

describe('programming unlock rules', () => {
  beforeEach(async () => {
    await resetDemoBackend();
  });

  it('keeps a programming lesson unlocked regardless of path or module position', async () => {
    const backend = makeBackend();
    await signUpFresh(backend, 'programming-lesson-open');

    const lessons = await backend.content.listLessons('mod-prog-java');
    expect(lessons).toHaveLength(1);
    expect(lessons[0]?.isLocked).toBe(false);
    await expect(backend.content.completeLesson('les-prog-java')).resolves.toMatchObject({
      xpAwarded: 40,
    });
  });

  it('locks programming exercises until the matching language lesson is completed', async () => {
    const backend = makeBackend();
    await signUpFresh(backend, 'programming-exercise-lock');

    await expect(
      backend.exercises.submitExercise('ex-prog-java-fill', 'int', 0),
    ).rejects.toMatchObject({ code: PROGRAMMING_LESSON_REQUIRED_CODE });

    await backend.content.completeLesson('les-prog-java');
    await expect(
      backend.exercises.submitExercise('ex-prog-java-fill', 'int', 0),
    ).resolves.toMatchObject({ passed: true });
  });

  it('unlocks only the completed language lesson problems', async () => {
    const backend = makeBackend();
    await signUpFresh(backend, 'programming-per-language');

    await backend.content.completeLesson('les-prog-java');
    await expect(
      backend.exercises.submitExercise('ex-prog-java-fill', 'int', 0),
    ).resolves.toMatchObject({ passed: true });
    await expect(
      backend.exercises.submitExercise('ex-prog-python-fill', '3', 0),
    ).rejects.toMatchObject({ code: PROGRAMMING_LESSON_REQUIRED_CODE });
  });

  it('counts only solved exercises and tracks tutorial state from visits and completion', () => {
    const overview = buildProgrammingOverview(
      [
        javaExercise('ex-prog-java-fill', true),
        javaExercise('ex-prog-java-fix-condition'),
        javaExercise('ex-prog-python-fill'),
      ],
      [javaLesson(), { ...javaLesson(), id: 'les-prog-python', moduleId: 'mod-prog-python', title: 'Python in one lesson' }],
      ['les-prog-java'],
    );

    expect(overview.total).toBe(3);
    expect(overview.solved).toBe(1);
    expect(overview.languages.find((entry) => entry.language === 'java')).toMatchObject({
      solved: 1,
      total: 2,
      lessonState: 'inProgress',
      lessonCompleted: false,
    });
    expect(overview.languages.find((entry) => entry.language === 'python')).toMatchObject({
      solved: 0,
      total: 1,
      lessonState: 'notStarted',
      lessonCompleted: false,
    });
  });

  it('maps exercise status from the language lesson, not from a module lock flag', () => {
    expect(getProgrammingExerciseStatus(javaExercise('ex-prog-java-fill'), { lessonCompleted: false, attempted: true })).toBe('locked');
    expect(getProgrammingExerciseStatus(javaExercise('ex-prog-java-fill'), { lessonCompleted: true, attempted: true })).toBe('attempted');
    expect(getProgrammingExerciseStatus(javaExercise('ex-prog-java-fill', true), { lessonCompleted: true })).toBe('solved');
  });

  it('still locks out-of-order lessons on the cybersecurity Learn path', async () => {
    const backend = makeBackend();
    await signUpFresh(backend, 'learn-path-unchanged');

    await expect(backend.content.completeLesson('les-phish-3')).rejects.toThrow('unlock this one');
  });
});
