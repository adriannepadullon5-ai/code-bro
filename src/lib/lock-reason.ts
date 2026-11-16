import type { LearningModule, LearningPath, Lesson } from '@/types';

function byOrderAsc<T extends { orderIndex: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.orderIndex - b.orderIndex);
}

/**
 * Short reason shown next to locked content, e.g.
 * `Complete “Check the sender” to unlock this lesson.`
 */
export function lessonLockReason(lessons: readonly Lesson[], lesson: Lesson): string | null {
  if (!lesson.isLocked) return null;
  const previous = [...byOrderAsc(lessons)]
    .reverse()
    .find((entry) => entry.orderIndex < lesson.orderIndex);
  if (previous && !previous.isCompleted) {
    return `Complete “${previous.title}” to unlock this lesson.`;
  }
  return 'Complete the earlier lessons in this module to unlock.';
}

export function moduleLockReason(modules: readonly LearningModule[], module: LearningModule): string | null {
  if (!module.isLocked) return null;
  const siblings = byOrderAsc(modules.filter((entry) => entry.pathId === module.pathId));
  const index = siblings.findIndex((entry) => entry.id === module.id);
  const previous = siblings[index - 1];
  if (previous && !previous.isCompleted) {
    return `Complete “${previous.title}” to unlock this module.`;
  }
  return 'Complete the earlier paths to unlock this module.';
}

export function pathLockReason(
  paths: readonly LearningPath[],
  modulesByPath: readonly (readonly LearningModule[])[],
  pathIndex: number,
): string | null {
  const modules = modulesByPath[pathIndex] ?? [];
  const first = modules[0];
  if (!first || !first.isLocked) return null;
  const previous = paths[pathIndex - 1];
  if (previous) {
    return `Complete “${previous.title}” to unlock this path.`;
  }
  return null;
}
