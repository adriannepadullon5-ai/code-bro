import type { Backend } from './types';
import { BackendNotImplementedError } from './types';

type AsyncMethod = (...args: unknown[]) => Promise<never>;

/**
 * Placeholder implementation used until M2 wires authentication and data.
 * Keeping both modes behind the same interface means screens never know which
 * backend they are talking to.
 */
export function createStubBackend(mode: Backend['mode']): Backend {
  const fail = (method: string): AsyncMethod => async () => {
    throw new BackendNotImplementedError(method);
  };

  return {
    mode,
    auth: {
      getSession: fail('auth.getSession'),
      signIn: fail('auth.signIn'),
      signUp: fail('auth.signUp'),
      signOut: fail('auth.signOut'),
      requestPasswordReset: fail('auth.requestPasswordReset'),
      requestAccountDeletion: fail('auth.requestAccountDeletion'),
      updateProfile: fail('auth.updateProfile'),
    },
    content: {
      getVersion: fail('content.getVersion'),
      listPaths: fail('content.listPaths'),
      getPath: fail('content.getPath'),
      listModules: fail('content.listModules'),
      getModule: fail('content.getModule'),
      listLessons: fail('content.listLessons'),
      getLesson: fail('content.getLesson'),
      completeLesson: fail('content.completeLesson'),
    },
    quizzes: {
      getQuiz: fail('quizzes.getQuiz'),
      getQuizForModule: fail('quizzes.getQuizForModule'),
      getQuestions: fail('quizzes.getQuestions'),
      startAttempt: fail('quizzes.startAttempt'),
      checkAnswer: fail('quizzes.checkAnswer'),
      submitAttempt: fail('quizzes.submitAttempt'),
    },
    exercises: {
      listExercises: fail('exercises.listExercises'),
      getExercise: fail('exercises.getExercise'),
      submitExercise: fail('exercises.submitExercise'),
      revealExerciseHint: fail('exercises.revealExerciseHint'),
      revealExerciseSolution: fail('exercises.revealExerciseSolution'),
    },
    challenges: {
      listChallenges: fail('challenges.listChallenges'),
      getChallenge: fail('challenges.getChallenge'),
      submitAnswer: fail('challenges.submitAnswer'),
      submitFlag: fail('challenges.submitFlag'),
      revealHint: fail('challenges.revealHint'),
    },
    gamification: {
      getProgress: fail('gamification.getProgress'),
      getProfile: fail('gamification.getProfile'),
      getLeaderboard: fail('gamification.getLeaderboard'),
      getLeaderboardOverview: fail('gamification.getLeaderboardOverview'),
      setLeaderboardVisibility: fail('gamification.setLeaderboardVisibility'),
      setNickname: fail('gamification.setNickname'),
      listBadges: fail('gamification.listBadges'),
      getStreak: fail('gamification.getStreak'),
    },
    admin: {
      getDashboardStats: fail('admin.getDashboardStats'),
      getAuditLog: fail('admin.getAuditLog'),
      listContent: fail('admin.listContent'),
      saveModule: fail('admin.saveModule'),
      saveLesson: fail('admin.saveLesson'),
      saveQuiz: fail('admin.saveQuiz'),
      getQuizQuestions: fail('admin.getQuizQuestions'),
      saveQuizQuestion: fail('admin.saveQuizQuestion'),
      saveExercise: fail('admin.saveExercise'),
      saveChallenge: fail('admin.saveChallenge'),
      saveBadge: fail('admin.saveBadge'),
      setPublished: fail('admin.setPublished'),
      listUsers: fail('admin.listUsers'),
      handleDeletionRequest: fail('admin.handleDeletionRequest'),
      deleteUser: fail('admin.deleteUser'),
    },
  };
}
