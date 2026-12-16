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
} from '@admin/types/admin';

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
