import { describe, expect, it } from '@jest/globals';

import {
  hasFieldErrors,
  validateBadge,
  validateChallenge,
  validateLesson,
  validateModule,
  validateQuestion,
  validateQuiz,
} from '../admin-validation';
import type { AdminContentItem } from '@/types';

function sibling(
  entity: string,
  contentId: string,
  data: Record<string, unknown>,
): AdminContentItem {
  return {
    entity,
    contentId,
    title: contentId,
    status: 'published',
    jsonbData: data,
  };
}

const modules = [
  sibling('module', 'mod-a', { pathId: 'path-a', orderIndex: 1 }),
  sibling('module', 'mod-b', { pathId: 'path-a', orderIndex: 2 }),
  sibling('module', 'mod-c', { pathId: 'path-b', orderIndex: 1 }),
];

const lessons = [
  sibling('lesson', 'les-a', { moduleId: 'mod-a', orderIndex: 1 }),
  sibling('lesson', 'les-b', { moduleId: 'mod-a', orderIndex: 2 }),
];

const moduleInput = {
  id: 'mod-new',
  pathId: 'path-a',
  slug: 'new-module',
  title: 'New module',
  description: '',
  icon: 'book-open',
  orderIndex: 3,
  xpReward: 100,
  published: false,
};

describe('validateModule', () => {
  it('accepts a complete module with a free order slot', () => {
    expect(hasFieldErrors(validateModule(moduleInput, modules))).toBe(false);
  });

  it('requires the id, parent path, slug and title', () => {
    const errors = validateModule(
      { ...moduleInput, id: '', pathId: '', slug: ' ', title: '' },
      modules,
    );
    expect(errors.id).toBeDefined();
    expect(errors.pathId).toBeDefined();
    expect(errors.slug).toBeDefined();
    expect(errors.title).toBeDefined();
  });

  it('rejects an order slot already used in the same path only', () => {
    expect(validateModule({ ...moduleInput, orderIndex: 2 }, modules).orderIndex).toBeDefined();
    // Same order in another path is fine.
    expect(
      validateModule({ ...moduleInput, pathId: 'path-b', orderIndex: 2 }, modules).orderIndex,
    ).toBeUndefined();
  });

  it('ignores the item being edited when checking order', () => {
    expect(
      validateModule({ ...moduleInput, id: 'mod-a', orderIndex: 1 }, modules).orderIndex,
    ).toBeUndefined();
  });

  it('rejects non-positive orders and negative XP', () => {
    expect(validateModule({ ...moduleInput, orderIndex: 0 }, modules).orderIndex).toBeDefined();
    expect(validateModule({ ...moduleInput, xpReward: -5 }, modules).xpReward).toBeDefined();
  });
});

describe('validateLesson', () => {
  const lessonInput = {
    id: 'les-new',
    moduleId: 'mod-a',
    slug: 'new-lesson',
    title: 'New lesson',
    orderIndex: 3,
    estimatedMinutes: 5,
    xpReward: 40,
  };

  it('accepts a valid lesson and rejects a taken order in the same module', () => {
    expect(hasFieldErrors(validateLesson(lessonInput, lessons))).toBe(false);
    expect(validateLesson({ ...lessonInput, orderIndex: 1 }, lessons).orderIndex).toBeDefined();
    expect(
      validateLesson({ ...lessonInput, moduleId: 'mod-b', orderIndex: 1 }, lessons).orderIndex,
    ).toBeUndefined();
  });

  it('rejects a missing module and a zero-minute estimate', () => {
    const errors = validateLesson({ ...lessonInput, moduleId: '', estimatedMinutes: 0 }, lessons);
    expect(errors.moduleId).toBeDefined();
    expect(errors.estimatedMinutes).toBeDefined();
  });
});

describe('validateQuiz', () => {
  const quizInput = {
    id: 'quiz-new',
    moduleId: 'mod-a',
    pathId: null,
    slug: 'new-quiz',
    title: 'New quiz',
    description: '',
    kind: 'module' as const,
    timeLimitSeconds: null,
    passScore: 70,
    xpReward: 100,
    published: true,
  };

  it('requires at least one question before publishing', () => {
    expect(validateQuiz(quizInput, 0).published).toBeDefined();
    expect(validateQuiz({ ...quizInput, published: false }, 0).published).toBeUndefined();
    expect(validateQuiz(quizInput, 1).published).toBeUndefined();
  });

  it('requires the parent for the selected kind and a sane pass score', () => {
    expect(validateQuiz({ ...quizInput, moduleId: null }, 1).moduleId).toBeDefined();
    expect(
      validateQuiz({ ...quizInput, kind: 'path', moduleId: null, pathId: null }, 1).pathId,
    ).toBeDefined();
    expect(validateQuiz({ ...quizInput, passScore: 120 }, 1).passScore).toBeDefined();
  });
});

describe('validateQuestion', () => {
  const question = {
    id: 'q-new',
    quizId: 'quiz-a',
    type: 'multiple_choice' as const,
    prompt: 'Pick one',
    codeSnippet: null,
    options: ['A', 'B'],
    points: 10,
    correctAnswer: 'A',
    acceptedAnswers: null,
    explanation: '',
  };

  it('accepts a valid multiple-choice answer', () => {
    expect(hasFieldErrors(validateQuestion(question))).toBe(false);
  });

  it('rejects an answer outside the options and too few options', () => {
    expect(validateQuestion({ ...question, correctAnswer: 'C' }).correctAnswer).toBeDefined();
    expect(validateQuestion({ ...question, options: ['A'] }).options).toBeDefined();
    expect(validateQuestion({ ...question, options: ['A', ' '] }).options).toBeDefined();
  });

  it('requires a boolean for true/false and an answer for fill-in questions', () => {
    expect(
      validateQuestion({ ...question, type: 'true_false', correctAnswer: null }).correctAnswer,
    ).toBeDefined();
    expect(
      validateQuestion({
        ...question,
        type: 'fill_blank',
        options: null,
        correctAnswer: '',
        acceptedAnswers: [],
      }).correctAnswer,
    ).toBeDefined();
    expect(
      validateQuestion({
        ...question,
        type: 'fill_blank',
        options: null,
        correctAnswer: '',
        acceptedAnswers: ['answer'],
      }).correctAnswer,
    ).toBeUndefined();
  });
});

describe('validateChallenge', () => {
  const challenge = {
    id: 'chal-new',
    slug: 'new-challenge',
    title: 'New challenge',
    category: 'phishing' as const,
    difficulty: 'beginner' as const,
    points: 100,
    prompt: 'Find the flag',
    payload: { type: 'text' as const, content: 'evidence' },
    flag: 'flag-value',
    acceptedFlags: [],
    explanation: '',
    estimatedMinutes: 3,
    published: true,
  };

  it('requires a flag on create but allows a blank flag on edit', () => {
    expect(validateChallenge(challenge, true).flag).toBeUndefined();
    expect(validateChallenge({ ...challenge, flag: '  ' }, true).flag).toBeDefined();
    expect(validateChallenge({ ...challenge, flag: '' }, false).flag).toBeUndefined();
  });

  it('requires the prompt and a positive estimate', () => {
    const errors = validateChallenge({ ...challenge, prompt: '', estimatedMinutes: 0 }, true);
    expect(errors.prompt).toBeDefined();
    expect(errors.estimatedMinutes).toBeDefined();
  });

  it('validates multiple-choice options and the hidden correct option id', () => {
    const choice = {
      ...challenge,
      answerType: 'multiple_choice' as const,
      options: [
        { id: 'opt-a', label: 'Unique passwords' },
        { id: 'opt-b', label: 'Reused password' },
      ],
      correctOptionId: 'opt-b',
      flag: '',
      acceptedFlags: [],
    };
    expect(validateChallenge(choice, true)).toEqual({});
    expect(validateChallenge({ ...choice, correctOptionId: 'opt-missing' }, true).correctOptionId).toBeDefined();
    expect(validateChallenge({ ...choice, options: [choice.options[0]!] }, true).options).toBeDefined();
    expect(
      validateChallenge(
        {
          ...choice,
          options: [
            { id: 'opt-a', label: 'First' },
            { id: 'opt-a', label: 'Second' },
          ],
        },
        true,
      ).options,
    ).toBeDefined();
  });

  it('requires a true/false option pair and a matching correct id', () => {
    const trueFalse = {
      ...challenge,
      answerType: 'true_false' as const,
      options: [
        { id: 'tf-true', label: 'True' },
        { id: 'tf-false', label: 'False' },
      ],
      correctOptionId: 'tf-false',
      flag: '',
      acceptedFlags: [],
    };
    expect(validateChallenge(trueFalse, true)).toEqual({});
    expect(
      validateChallenge({ ...trueFalse, correctOptionId: 'false' }, true).correctOptionId,
    ).toBeDefined();
    expect(
      validateChallenge({ ...trueFalse, options: [{ id: 'yes', label: 'Yes' }] }, true).options,
    ).toBeDefined();
  });

  it('requires a typed answer only for identification challenges', () => {
    const identification = {
      ...challenge,
      answerType: 'identification' as const,
      options: [],
      correctOptionId: '',
      flag: '',
    };
    expect(validateChallenge(identification, true).flag).toBeDefined();
    expect(validateChallenge({ ...identification, flag: 'answer.example' }, true)).toEqual({});
  });
});

describe('validateBadge', () => {
  it('requires id, slug and title', () => {
    expect(validateBadge({ id: 'b', slug: 'b', title: 'B' })).toEqual({});
    expect(validateBadge({ id: '', slug: '', title: '' })).toEqual({
      id: 'Badge id is required.',
      slug: 'Slug is required.',
      title: 'Title is required.',
    });
  });
});
