import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import type { Exercise, LearningModule, LearningPath, Lesson, Quiz } from '@/types';

export const learningKeys = {
  all: ['learning'] as const,
  overview: () => [...learningKeys.all, 'overview'] as const,
  module: (moduleId: string) => [...learningKeys.all, 'module', moduleId] as const,
  lesson: (lessonId: string) => [...learningKeys.all, 'lesson', lessonId] as const,
};

export type LearnOverview = {
  paths: LearningPath[];
  /** Module lists aligned with `paths` by index. */
  modules: LearningModule[][];
};

export function useLearnOverview() {
  return useQuery<LearnOverview>({
    queryKey: learningKeys.overview(),
    queryFn: async () => {
      const backend = getBackend();
      const paths = await backend.content.listPaths();
      const modules = await Promise.all(paths.map((path) => backend.content.listModules(path.id)));
      return { paths, modules };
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
  return useQuery<ModuleDetail>({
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
  return useQuery<LessonDetail>({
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
    mutationFn: (lessonId: string) => getBackend().content.completeLesson(lessonId),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: learningKeys.all });
      queryClient.invalidateQueries({ queryKey: ['gamification'] });
      await useAuthStore.getState().refreshProfile();
    },
  });
}
