import type { LessonBlock } from '@/types';

export interface AdminStats {
  totalUsers: number;
  totalLessons: number;
  totalQuizzes: number;
  totalChallenges: number;
  activeLearners: number;
  /** Share of users with at least one completed lesson, percent. */
  completionRatePct: number;
  /** Draft content plus unhandled deletion requests awaiting admin action. */
  pendingReviews: number;
}

export interface AdminAuditEntry {
  id: string;
  adminId: string;
  action: string;
  entity: string;
  entityId: string;
  timestamp: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

/**
 * One learner row in the admin users view. Deliberately limited to what admins
 * need for support: no email, no XP editing and no impersonation.
 */
export interface AdminUserRow {
  id: string;
  displayName: string;
  level: number;
  xp: number;
  streakCurrent: number;
  lessonsCompleted: number;
  lessonsTotal: number;
  joinedAt: string;
  deletionRequestedAt: string | null;
  deletionRequestHandledAt: string | null;
  isAdmin: boolean;
}

export interface AdminContentInput {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  summary: string;
  content: LessonBlock[];
  orderIndex: number;
  estimatedMinutes: number;
  xpReward: number;
  published: boolean;
}

export interface AdminContentResult {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  summary: string;
  content: LessonBlock[];
  orderIndex: number;
  estimatedMinutes: number;
  xpReward: number;
  published: boolean;
}

export interface AdminContentItem {
  entity: string;
  contentId: string;
  title: string;
  status: 'published' | 'draft';
  jsonbData: Record<string, unknown>;
}

export interface AdminModuleInput {
  id: string;
  pathId: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  orderIndex: number;
  xpReward: number;
  published: boolean;
}

export interface AdminQuizInput {
  id: string;
  moduleId: string | null;
  pathId: string | null;
  slug: string;
  title: string;
  description: string;
  kind: 'module' | 'path';
  timeLimitSeconds: number | null;
  passScore: number;
  xpReward: number;
  published: boolean;
}

/** Full question row, including answers. Admin-only. */
export interface AdminQuestion {
  id: string;
  quizId: string;
  type: QuestionType;
  prompt: string;
  codeSnippet: string | null;
  options: string[] | null;
  points: number;
  correctAnswer: string | boolean | null;
  acceptedAnswers: string[] | null;
  explanation: string;
}

export interface AdminQuestionInput {
  id: string;
  quizId: string;
  type: QuestionType;
  prompt: string;
  codeSnippet: string | null;
  options: string[] | null;
  points: number;
  correctAnswer: string | boolean | null;
  acceptedAnswers: string[] | null;
  explanation: string;
}

export interface AdminExerciseInput {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  language: CodeLanguage;
  /** New admin exercises default to pattern-checked code. */
  kind?: ExerciseKind;
  prompt: string;
  starterCode: string;
  /** Optional canonical answer; seeded exercises always provide one. */
  solution?: string;
  hints: string[];
  xpReward: number;
  published: boolean;
}

export interface AdminChallengeInput {
  id: string;
  slug: string;
  title: string;
  category: ChallengeCategory;
  difficulty: Difficulty;
  points: number;
  prompt: string;
  payload: ChallengePayload;
  /** Defaults to identification so existing admin callers stay valid. */
  answerType?: ChallengeAnswerType;
  /** Public option labels and ids. Empty for identification challenges. */
  options?: ChallengeOption[];
  /** Admin-only: which option id is correct. Never returned to learner clients. */
  correctOptionId?: string;
  /** Plain text from the form; hashed before storage. Blank keeps the old hash on edit. */
  flag: string;
  acceptedFlags: string[];
  explanation: string;
  estimatedMinutes: number;
  published: boolean;
}

export interface AdminBadgeInput {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  published: boolean;
}

/** Entities the admin editor can toggle published/draft on. */
export type AdminPublishEntity =
  | 'module'
  | 'lesson'
  | 'quiz'
  | 'challenge'
  | 'exercise'
  | 'badge';
