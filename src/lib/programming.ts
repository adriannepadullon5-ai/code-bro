/**
 * Shared identifiers and rules for the programming curriculum. Keeping the path
 * and id prefixes here stops the Programming tab, badge rules and Learn filter
 * from drifting apart.
 */
import type { Exercise, Lesson } from '@/types';

export const PROGRAMMING_PATH_ID = 'path-programming';

export const PROGRAMMING_LANGUAGES = ['java', 'python', 'css', 'html'] as const;
export type ProgrammingLanguage = (typeof PROGRAMMING_LANGUAGES)[number];

/** Client-facing code for a locked programming language. */
export const PROGRAMMING_LESSON_REQUIRED_CODE = 'PROGRAMMING_LESSON_REQUIRED';
/** Client-facing code when a solution is requested too early. */
export const PROGRAMMING_SOLUTION_NOT_READY_CODE = 'PROGRAMMING_SOLUTION_NOT_READY';
/** Postgres SQLSTATE mapped to PROGRAMMING_LESSON_REQUIRED_CODE. */
export const PROGRAMMING_LESSON_REQUIRED_SQLSTATE = 'PGR01';
/** Postgres SQLSTATE mapped to PROGRAMMING_SOLUTION_NOT_READY_CODE. */
export const PROGRAMMING_SOLUTION_NOT_READY_SQLSTATE = 'PGR02';

export const PROGRAMMING_LANGUAGE_LABELS: Record<ProgrammingLanguage, string> = {
  java: 'Java',
  python: 'Python',
  css: 'CSS',
  html: 'HTML',
};

export function isProgrammingLanguage(value: string): value is ProgrammingLanguage {
  return (PROGRAMMING_LANGUAGES as readonly string[]).includes(value);
}

export function isProgrammingModuleId(moduleId: string): boolean {
  return moduleId.startsWith('mod-prog-');
}

export function isProgrammingExerciseId(exerciseId: string): boolean {
  return exerciseId.startsWith('ex-prog-');
}

export function isProgrammingLessonId(lessonId: string): boolean {
  return lessonId.startsWith('les-prog-');
}

export function languageFromModuleId(moduleId: string): ProgrammingLanguage | null {
  const value = moduleId.replace(/^mod-prog-/, '');
  return isProgrammingLanguage(value) ? value : null;
}

export function languageFromLesson(lesson: Pick<Lesson, 'moduleId'>): ProgrammingLanguage | null {
  return languageFromModuleId(lesson.moduleId);
}

export function languageFromExercise(
  exercise: Pick<Exercise, 'id' | 'moduleId' | 'language'>,
): ProgrammingLanguage | null {
  const idPrefix = exercise.id.replace(/^ex-prog-/, '').split('-')[0] ?? '';
  if (isProgrammingLanguage(idPrefix)) return idPrefix;
  if (isProgrammingLanguage(exercise.language)) return exercise.language;
  return languageFromModuleId(exercise.moduleId);
}

export function lessonIdForLanguage(language: ProgrammingLanguage): string {
  return `les-prog-${language}`;
}

export function programmingLockedMessage(language: ProgrammingLanguage | null): string {
  return language
    ? `Finish the ${PROGRAMMING_LANGUAGE_LABELS[language]} lesson to unlock these problems.`
    : 'Finish this language lesson to unlock these problems.';
}

export type ProgrammingExerciseStatus = 'solved' | 'attempted' | 'locked' | 'start';
export type ProgrammingLessonStatus = 'notStarted' | 'inProgress' | 'completed';

export function getProgrammingExerciseStatus(
  exercise: Pick<Exercise, 'isCompleted'>,
  flags: { lessonCompleted?: boolean; attempted?: boolean } = {},
): ProgrammingExerciseStatus {
  if (flags.lessonCompleted === false) return 'locked';
  if (exercise.isCompleted) return 'solved';
  if (flags.attempted) return 'attempted';
  return 'start';
}

export function getProgrammingLessonStatus(
  lesson: Pick<Lesson, 'isCompleted'>,
  visitedLessonIds: readonly string[] = [],
  lessonId = '',
): ProgrammingLessonStatus {
  if (lesson.isCompleted) return 'completed';
  if (lessonId && visitedLessonIds.includes(lessonId)) return 'inProgress';
  return 'notStarted';
}

export type ProgrammingLanguageOverview = {
  language: ProgrammingLanguage;
  label: string;
  moduleId: string;
  lesson: Lesson | null;
  lessonId: string;
  lessonCompleted: boolean;
  lessonState: ProgrammingLessonStatus;
  exercises: Exercise[];
  solved: number;
  total: number;
};

export type ProgrammingOverview = {
  languages: ProgrammingLanguageOverview[];
  solved: number;
  total: number;
  lessonsCompleted: number;
};

/** Counts come only from passed submissions; visits never count as solved. */
export function buildProgrammingOverview(
  exercises: readonly Exercise[],
  lessons: readonly Lesson[],
  visitedIds: readonly string[] = [],
): ProgrammingOverview {
  const languages = PROGRAMMING_LANGUAGES.map((language): ProgrammingLanguageOverview => {
    const moduleId = `mod-prog-${language}`;
    const lessonId = lessonIdForLanguage(language);
    const lesson = lessons.find((entry) => languageFromLesson(entry) === language) ?? null;
    const languageExercises = exercises.filter(
      (exercise) => languageFromExercise(exercise) === language,
    );
    const lessonCompleted = lesson?.isCompleted === true;

    return {
      language,
      label: PROGRAMMING_LANGUAGE_LABELS[language],
      moduleId,
      lesson,
      lessonId,
      lessonCompleted,
      lessonState: getProgrammingLessonStatus(lesson ?? { isCompleted: false }, visitedIds, lessonId),
      exercises: languageExercises,
      solved: languageExercises.filter((exercise) => exercise.isCompleted).length,
      total: languageExercises.length,
    };
  });

  return {
    languages,
    solved: languages.reduce((sum, entry) => sum + entry.solved, 0),
    total: languages.reduce((sum, entry) => sum + entry.total, 0),
    lessonsCompleted: languages.filter((entry) => entry.lessonCompleted).length,
  };
}

export const EXERCISE_KIND_LABELS = {
  code: 'Code',
  'fill-in-the-blank': 'Fill in the blank',
  'fix-the-bug': 'Fix the bug',
  'arrange-code': 'Arrange code',
} as const;
