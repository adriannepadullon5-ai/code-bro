export type ProgressionPath = { id: string; orderIndex: number };
export type ProgressionModule = { id: string; pathId: string; orderIndex: number };
export type ProgressionLesson = { id: string; moduleId: string; orderIndex: number };

export type ProgressionContent = {
  paths: ProgressionPath[];
  modules: ProgressionModule[];
  lessons: ProgressionLesson[];
  /** Free-practice paths bypass the sequential Learn gates. */
  freePathIds?: readonly string[];
};

/**
 * Content unlock rules shared by every backend:
 * - lessons unlock in order inside a module
 * - modules unlock in order inside a path
 * - a path unlocks when the previous path is fully complete
 * - explicitly free paths (Programming) bypass those gates without changing Learn
 */
export function createProgression(content: ProgressionContent) {
  const byOrder = <T extends { orderIndex: number }>(items: T[]) =>
    [...items].sort((a, b) => a.orderIndex - b.orderIndex);

  function isFreePath(pathId: string): boolean {
    return content.freePathIds?.includes(pathId) ?? false;
  }

  function moduleCompleted(moduleId: string, completedLessons: readonly string[]): boolean {
    const lessons = content.lessons.filter((lesson) => lesson.moduleId === moduleId);
    return lessons.length > 0 && lessons.every((lesson) => completedLessons.includes(lesson.id));
  }

  function pathCompleted(pathId: string, completedLessons: readonly string[]): boolean {
    const modules = content.modules.filter((module) => module.pathId === pathId);
    return (
      modules.length > 0 &&
      modules.every((module) => moduleCompleted(module.id, completedLessons))
    );
  }

  function pathUnlocked(pathId: string, completedLessons: readonly string[]): boolean {
    if (isFreePath(pathId)) return true;
    const ordered = byOrder(content.paths);
    const index = ordered.findIndex((path) => path.id === pathId);
    if (index <= 0) return true;
    return pathCompleted(ordered[index - 1]!.id, completedLessons);
  }

  function moduleUnlocked(moduleId: string, completedLessons: readonly string[]): boolean {
    const module = content.modules.find((entry) => entry.id === moduleId);
    if (!module) return false;
    if (isFreePath(module.pathId)) return true;
    if (!pathUnlocked(module.pathId, completedLessons)) return false;

    const siblings = byOrder(
      content.modules.filter((entry) => entry.pathId === module.pathId),
    );
    const index = siblings.findIndex((entry) => entry.id === moduleId);
    if (index <= 0) return true;
    return moduleCompleted(siblings[index - 1]!.id, completedLessons);
  }

  function lessonUnlocked(lessonId: string, completedLessons: readonly string[]): boolean {
    const lesson = content.lessons.find((entry) => entry.id === lessonId);
    if (!lesson) return false;
    const module = content.modules.find((entry) => entry.id === lesson.moduleId);
    if (module && isFreePath(module.pathId)) return true;
    if (!moduleUnlocked(lesson.moduleId, completedLessons)) return false;

    const siblings = byOrder(
      content.lessons.filter((entry) => entry.moduleId === lesson.moduleId),
    );
    const index = siblings.findIndex((entry) => entry.id === lessonId);
    if (index <= 0) return true;
    return completedLessons.includes(siblings[index - 1]!.id);
  }

  return { moduleCompleted, pathCompleted, pathUnlocked, moduleUnlocked, lessonUnlocked };
}
