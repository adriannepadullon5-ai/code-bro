import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { buildAnswerList } from '@/lib/quiz';
import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';
import type { Quiz, QuizAnswer, QuizAttempt, QuizQuestion, QuizResult } from '@/types';

export { buildAnswerList };

export const quizKeys = {
  all: ['quiz'] as const,
  quiz: (quizId: string) => [...quizKeys.all, 'quiz', quizId] as const,
  attempt: (attemptId: string) => [...quizKeys.all, 'attempt', attemptId] as const,
  result: (attemptId: string) => [...quizKeys.all, 'result', attemptId] as const,
};

export type QuizBundle = {
  quiz: Quiz;
  questions: QuizQuestion[];
  moduleTitle?: string;
};

export function useQuiz(quizId: string) {
  return useQuery<QuizBundle>({
    queryKey: quizKeys.quiz(quizId),
    queryFn: async (): Promise<QuizBundle> => {
      const backend = getBackend();
      const quiz = await backend.quizzes.getQuiz(quizId);
      if (!quiz) throw new Error('That quiz does not exist.');
      const questions = await backend.quizzes.getQuestions(quizId);
      let moduleTitle: string | undefined;
      if (quiz.moduleId) {
        const module = await backend.content.getModule(quiz.moduleId);
        moduleTitle = module?.title;
      }
      return { quiz, questions, moduleTitle };
    },
    enabled: Boolean(quizId),
  });
}

export function useStartQuizAttempt(quizId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => getBackend().quizzes.startAttempt(quizId),
    onSuccess: (attempt) => {
      queryClient.setQueryData(quizKeys.attempt(attempt.id), attempt);
    },
  });
}

/** Grades a single answer for instant feedback without completing the attempt. */
export function useCheckQuizAnswer() {
  return useMutation({
    mutationFn: ({
      attemptId,
      questionId,
      answer,
    }: {
      attemptId: string;
      questionId: string;
      answer: QuizAnswer['answer'];
    }) => getBackend().quizzes.checkAnswer(attemptId, questionId, answer),
  });
}

export function useSubmitQuizAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ attemptId, answers }: { attemptId: string; answers: QuizAnswer[] }) =>
      getBackend().quizzes.submitAttempt(attemptId, answers),
    onSuccess: (result, variables) => {
      queryClient.setQueryData(quizKeys.result(result.attempt.id), result);
      queryClient.invalidateQueries({ queryKey: quizKeys.all });
      queryClient.invalidateQueries({ queryKey: ['gamification'] });
      void useAuthStore.getState().refreshProfile();
    },
  });
}

/** A started (or retried) attempt, read from the TanStack Query cache. */
export function useQuizAttempt(attemptId: string | undefined) {
  const queryClient = useQueryClient();
  const key = quizKeys.attempt(attemptId ?? 'none');
  return useQuery<QuizAttempt | null>({
    queryKey: key,
    queryFn: async () => queryClient.getQueryData<QuizAttempt>(key) ?? null,
    enabled: Boolean(attemptId),
  });
}

/** The graded result for a submitted attempt, read from the TanStack Query cache. */
export function useQuizResult(attemptId: string | undefined) {
  const queryClient = useQueryClient();
  const key = quizKeys.result(attemptId ?? 'none');
  return useQuery<QuizResult | null>({
    queryKey: key,
    queryFn: async () => queryClient.getQueryData<QuizResult>(key) ?? null,
    enabled: Boolean(attemptId),
  });
}
