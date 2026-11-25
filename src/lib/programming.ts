/**
 * Shared identifiers for the programming curriculum. Keeping the path and id
 * prefixes here stops the Programming tab, badge rules and Learn filter from
 * drifting apart.
 */
export const PROGRAMMING_PATH_ID = 'path-programming';

export function isProgrammingModuleId(moduleId: string): boolean {
  return moduleId.startsWith('mod-prog-');
}

export function isProgrammingExerciseId(exerciseId: string): boolean {
  return exerciseId.startsWith('ex-prog-');
}

export const EXERCISE_KIND_LABELS = {
  code: 'Code',
  'fill-in-the-blank': 'Fill in the blank',
  'fix-the-bug': 'Fix the bug',
  'arrange-code': 'Arrange code',
} as const;
