import type {
  AdminAuditEntry,
  AdminBadgeInput,
  AdminChallengeInput,
  AdminContentInput,
  AdminContentItem,
  AdminContentResult,
  AdminExerciseInput,
  AdminModuleInput,
  AdminPublishEntity,
  AdminQuestion,
  AdminQuestionInput,
  AdminQuizInput,
  AdminStats,
  AdminUserRow,
  AuthCredentials,
  AuthSession,
  Badge,
  Challenge,
  ChallengeDetail,
  ChallengeHint,
  ChallengeResult,
  Exercise,
  ExerciseResult,
  LearningModule,
  LearningPath,
  Leaderboard,
  LeaderboardOverview,
  Lesson,
  LessonCompletionResult,
  Profile,
  ProfileUpdate,
  ProgressData,
  Quiz,
  QuizAnswer,
  QuizAnswerCheck,
  QuizAttempt,
  QuizQuestion,
  QuizResult,
  SignUpInput,
  StreakSummary,
} from '@/types';

export interface AuthService {
  getSession(): Promise<AuthSession | null>;
  signIn(credentials: AuthCredentials): Promise<AuthSession>;
  signUp(input: SignUpInput): Promise<AuthSession>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  /** Records a deletion request; no data is removed automatically. */
  requestAccountDeletion(): Promise<void>;
  updateProfile(update: ProfileUpdate): Promise<Profile>;
}

export interface ContentService {
  /** Monotonic server-side counter bumped by every content write. */
  getVersion(): Promise<number>;
  listPaths(): Promise<LearningPath[]>;
  getPath(pathId: string): Promise<LearningPath | null>;
  listModules(pathId: string): Promise<LearningModule[]>;
  getModule(moduleId: string): Promise<LearningModule | null>;
  listLessons(moduleId: string): Promise<Lesson[]>;
  getLesson(lessonId: string): Promise<Lesson | null>;
  completeLesson(lessonId: string): Promise<LessonCompletionResult>;
}

export interface QuizService {
  getQuiz(quizId: string): Promise<Quiz | null>;
  getQuizForModule(moduleId: string): Promise<Quiz | null>;
  getQuestions(quizId: string): Promise<QuizQuestion[]>;
  startAttempt(quizId: string): Promise<QuizAttempt>;
  /** Grades one answer for instant feedback. Never completes the attempt. */
  checkAnswer(
    attemptId: string,
    questionId: string,
    answer: QuizAnswer['answer'],
  ): Promise<QuizAnswerCheck>;
  submitAttempt(attemptId: string, answers: QuizAnswer[]): Promise<QuizResult>;
}

export interface ExerciseService {
  listExercises(moduleId: string): Promise<Exercise[]>;
  getExercise(exerciseId: string): Promise<Exercise | null>;
  submitExercise(
    exerciseId: string,
    code: string,
    hintsUsed: number,
  ): Promise<ExerciseResult>;
  /** Reveals the next programming hint from the server, one at a time. */
  revealExerciseHint(exerciseId: string): Promise<string>;
  /** Reveals the static answer key only after the server's failure threshold. */
  revealExerciseSolution(exerciseId: string): Promise<string>;
}

export interface ChallengeService {
  listChallenges(): Promise<Challenge[]>;
  getChallenge(challengeId: string): Promise<ChallengeDetail | null>;
  /** Canonical answer write; identification text or a choice option id. */
  submitAnswer(challengeId: string, answer: string): Promise<ChallengeResult>;
  /** @deprecated Use `submitAnswer`; kept for older callers and queued writes. */
  submitFlag(challengeId: string, flag: string): Promise<ChallengeResult>;
  revealHint(
    challengeId: string,
    hintId: string,
  ): Promise<{ hint: ChallengeHint; pointsSpent: number }>;
}

export interface GamificationService {
  /** The single progress/profile read shared by every screen. */
  getProgress(): Promise<ProgressData>;
  getProfile(): Promise<Profile>;
  getLeaderboard(scope: Leaderboard['scope']): Promise<Leaderboard>;
  /** Privacy-safe snapshot with the caller's rank, streak and window metadata. */
  getLeaderboardOverview(scope: Leaderboard['scope']): Promise<LeaderboardOverview>;
  setLeaderboardVisibility(visible: boolean): Promise<void>;
  setNickname(nickname: string): Promise<void>;
  listBadges(): Promise<Badge[]>;
  getStreak(): Promise<StreakSummary>;
}

export interface AdminService {
  getDashboardStats(): Promise<AdminStats>;
  getAuditLog(limit?: number): Promise<AdminAuditEntry[]>;
  listContent(entity: string, status?: 'all' | 'published' | 'draft'): Promise<AdminContentItem[]>;
  saveModule(input: AdminModuleInput): Promise<AdminContentItem>;
  saveLesson(input: AdminContentInput): Promise<AdminContentResult>;
  saveQuiz(input: AdminQuizInput): Promise<AdminContentItem>;
  getQuizQuestions(quizId: string): Promise<AdminQuestion[]>;
  saveQuizQuestion(input: AdminQuestionInput): Promise<AdminQuestion>;
  saveExercise(input: AdminExerciseInput): Promise<AdminContentItem>;
  saveChallenge(input: AdminChallengeInput): Promise<AdminContentItem>;
  saveBadge(input: AdminBadgeInput): Promise<AdminContentItem>;
  setPublished(entity: AdminPublishEntity, id: string, published: boolean): Promise<AdminContentItem>;
  /** Learner rows for the users view; search matches display names. */
  listUsers(search?: string): Promise<AdminUserRow[]>;
  handleDeletionRequest(userId: string): Promise<void>;
  /** Permanently deletes a non-admin account and its progress. */
  deleteUser(userId: string): Promise<void>;
}

export interface Backend {
  mode: 'demo' | 'supabase';
  auth: AuthService;
  content: ContentService;
  quizzes: QuizService;
  exercises: ExerciseService;
  challenges: ChallengeService;
  gamification: GamificationService;
  admin: AdminService;
}

export class BackendNotImplementedError extends Error {
  constructor(method: string) {
    super(`[backend] ${method} is not wired yet.`);
    this.name = 'BackendNotImplementedError';
  }
}

/** A backend rejection with a stable machine-readable code for the client. */
export class BackendError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'BackendError';
  }
}

export function hasBackendErrorCode(error: unknown, code: string): boolean {
  return error instanceof BackendError && error.code === code;
}
