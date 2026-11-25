import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useOfflineQuery } from '@/hooks/use-offline-query';
import { refreshProgressAfterMutation } from '@/hooks/use-progress';
import { getBackend } from '@/services/backend';
import { dismissWrite, enqueueWrite, isPermanentWriteFailure } from '@/lib/offline-queue';
import { PROGRAMMING_PATH_ID } from '@/lib/programming';
import { exerciseKeys, learningKeys } from '@/lib/query-keys';
import type { Exercise, LearningModule, LearningPath, Lesson, Quiz } from '@/types';

export { learningKeys };

export type LearnOverview = {
  paths: LearningPath[];
  /** Module lists aligned with `paths` by index. */
  modules: LearningModule[][];
};

export function useLearnOverview() {
  return useOfflineQuery<LearnOverview>({
    cacheKey: 'overview',
    queryKey: learningKeys.overview(),
    queryFn: async () => {
      const backend = getBackend();
      const paths = await backend.content.listPaths();
      const modules = await Promise.all(paths.map((path) => backend.content.listModules(path.id)));
      return { paths, modules };
    },
  });
}

export type ProgrammingCatalog = {
  modules: LearningModule[];
  lessons: Lesson[];
  exercises: Exercise[];
};

/** Every programming tutorial and problem, read from the same backends as Learn. */
export function useProgrammingCatalog() {
  return useOfflineQuery<ProgrammingCatalog>({
    cacheKey: 'programming-catalog',
    queryKey: learningKeys.programming(),
    queryFn: async (): Promise<ProgrammingCatalog> => {
      const backend = getBackend();
      const modules = await backend.content.listModules(PROGRAMMING_PATH_ID);
      const details = await Promise.all(
        modules.map(async (module) => ({
          lessons: await backend.content.listLessons(module.id),
          exercises: await backend.exercises.listExercises(module.id),
        })),
      );
      return {
        modules,
        lessons: details.flatMap((detail) => detail.lessons),
        exercises: details.flatMap((detail) => detail.exercises),
      };
    },
  });
}

export type ModuleDetail = {
  module: LearningModule | null;
  lessons: Lesson[];
  modules: LearningModule[];
  quiz: Quiz | null;
  exercises: Exercise[];
};

export function useModuleDetail(moduleId: string) {
  return useOfflineQuery<ModuleDetail>({
    cacheKey: `module:${moduleId}`,
    queryKey: learningKeys.module(moduleId),
    queryFn: async (): Promise<ModuleDetail> => {
      const backend = getBackend();
      const module = await backend.content.getModule(moduleId);
      if (!module) {
        return { module: null, lessons: [], modules: [], quiz: null, exercises: [] };
      }
      const [lessons, modules, quiz, exercises] = await Promise.all([
        backend.content.listLessons(moduleId),
        backend.content.listModules(module.pathId),
        backend.quizzes.getQuizForModule(moduleId),
        backend.exercises.listExercises(moduleId),
      ]);
      return { module, lessons, modules, quiz, exercises };
    },
    enabled: Boolean(moduleId),
  });
}
export type LessonDetail = {
  lesson: Lesson | null;
  module: LearningModule | null;
  lessons: Lesson[];
};

export function useLessonDetail(lessonId: string) {
  return useOfflineQuery<LessonDetail>({
    cacheKey: `lesson:${lessonId}`,
    queryKey: learningKeys.lesson(lessonId),
    queryFn: async (): Promise<LessonDetail> => {
      const backend = getBackend();
      const lesson = await backend.content.getLesson(lessonId);
      if (!lesson) {
        return { lesson: null, module: null, lessons: [] };
      }
      const [module, lessons] = await Promise.all([
        backend.content.getModule(lesson.moduleId),
        backend.content.listLessons(lesson.moduleId),
      ]);
      return { lesson, module, lessons };
    },
    enabled: Boolean(lessonId),
  });
}

export function useCompleteLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (lessonId: string) => {
      try {
        return await getBackend().content.completeLesson(lessonId);
      } catch (error) {
        if (!isPermanentWriteFailure(error)) {
          // Offline: queue the progress write and let the sync replay it. The
          // backend treats completions idempotently, so a retry cannot double-award.
          await enqueueWrite({ id: `lesson:${lessonId}`, kind: 'lesson', lessonId });
        }
        throw error;
      }
    },
    onSuccess: async (_result, variables) => {
      await dismissWrite(`lesson:${variables}`);
      // Completing a programming lesson unlocks that language's problems on
      // every screen without a reload. Learn sequencing stays unchanged.
      await queryClient.invalidateQueries({ queryKey: learningKeys.programming() });
      await queryClient.invalidateQueries({ queryKey: learningKeys.lesson(variables) });
      await queryClient.invalidateQueries({ queryKey: exerciseKeys.all });
      await refreshProgressAfterMutation(queryClient);
    },
  });
}
