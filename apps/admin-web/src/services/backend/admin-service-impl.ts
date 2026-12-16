import { BackendError } from '@/services/backend/types';
import {
  PROGRAMMING_LESSON_REQUIRED_CODE,
  PROGRAMMING_LESSON_REQUIRED_SQLSTATE,
  PROGRAMMING_SOLUTION_NOT_READY_CODE,
  PROGRAMMING_SOLUTION_NOT_READY_SQLSTATE,
} from '@/lib/programming';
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
import type {
  ChallengeAnswerType,
  ChallengeOption,
  LessonBlock,
  QuestionType,
} from '@/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AdminService } from './types';
import { getSupabaseClient as getEnvSupabaseClient } from '../supabase-client';

type AdminAuditRow = {
  id: string;
  admin_id: string;
  action: string;
  entity: string;
  entity_id: string;
  timestamp: string;
  before: unknown;
  after: unknown;
};

type AdminContentRow = {
  entity: string;
  content_id: string;
  title: string;
  status: string;
  jsonb_data: unknown;
};

type AdminUserDataRow = {
  id: string;
  display_name: string;
  level: number;
  xp: number;
  streak_current: number;
  lessons_completed: number;
  lessons_total: number;
  joined_at: string;
  deletion_requested_at: string | null;
  deletion_request_handled_at: string | null;
  is_admin: boolean;
};

function fail(scope: string, error: { code?: string; message: string } | null): never {
  const sqlstate = error?.code;
  if (sqlstate === PROGRAMMING_LESSON_REQUIRED_SQLSTATE) {
    throw new BackendError(
      PROGRAMMING_LESSON_REQUIRED_CODE,
      error?.message ?? 'Finish this language lesson to unlock these problems.',
    );
  }
  if (sqlstate === PROGRAMMING_SOLUTION_NOT_READY_SQLSTATE) {
    throw new BackendError(
      PROGRAMMING_SOLUTION_NOT_READY_CODE,
      error?.message ?? 'Check your answer three times before revealing the solution.',
    );
  }
  throw new Error(`[supabase:${scope}] ${error?.message ?? 'Request failed.'}`);
}

function jsonData<T>(value: unknown, scope: string): T {
  if (value === null || value === undefined) fail(scope, null);
  return value as T;
}

function adminStr(value: unknown, fallback = ''): string {
  return value === null || value === undefined ? fallback : String(value);
}

function adminNum(value: unknown, fallback = 0): number {
  return value === null || value === undefined ? fallback : Number(value);
}

/**
 * Canonical editor shape. The database speaks snake_case; the admin UI and the
 * demo backend speak camelCase, so every content row passes through here.
 */
function normalizeAdminData(entity: string, raw: unknown): Record<string, unknown> {
  const row = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown> | null;
  const data = row ?? {};
  const pick = (camel: string, snake: string) => data[camel] ?? data[snake];
  switch (entity) {
    case 'module':
      return {
        id: adminStr(pick('id', 'id')),
        pathId: adminStr(pick('pathId', 'path_id')),
        slug: adminStr(pick('slug', 'slug')),
        title: adminStr(pick('title', 'title')),
        description: adminStr(pick('description', 'description')),
        icon: adminStr(pick('icon', 'icon'), 'book-open'),
        orderIndex: adminNum(pick('orderIndex', 'order_index')),
        xpReward: adminNum(pick('xpReward', 'xp_reward')),
        isPublished: Boolean(pick('isPublished', 'is_published')),
      };
    case 'lesson':
      return {
        id: adminStr(pick('id', 'id')),
        moduleId: adminStr(pick('moduleId', 'module_id')),
        slug: adminStr(pick('slug', 'slug')),
        title: adminStr(pick('title', 'title')),
        summary: adminStr(pick('summary', 'summary')),
        content: pick('content', 'content') ?? [],
        orderIndex: adminNum(pick('orderIndex', 'order_index')),
        estimatedMinutes: adminNum(pick('estimatedMinutes', 'estimated_minutes'), 5),
        xpReward: adminNum(pick('xpReward', 'xp_reward')),
        isPublished: Boolean(pick('isPublished', 'is_published')),
      };
    case 'quiz':
      return {
        id: adminStr(pick('id', 'id')),
        moduleId: (pick('moduleId', 'module_id') as string | null) ?? null,
        pathId: (pick('pathId', 'path_id') as string | null) ?? null,
        slug: adminStr(pick('slug', 'slug')),
        title: adminStr(pick('title', 'title')),
        description: adminStr(pick('description', 'description')),
        kind: adminStr(pick('kind', 'kind'), 'module'),
        timeLimitSeconds: (pick('timeLimitSeconds', 'time_limit_seconds') as number | null) ?? null,
        passScore: adminNum(pick('passScore', 'pass_score'), 70),
        xpReward: adminNum(pick('xpReward', 'xp_reward')),
        isPublished: Boolean(pick('isPublished', 'is_published')),
      };
    case 'exercise':
      return {
        id: adminStr(pick('id', 'id')),
        moduleId: adminStr(pick('moduleId', 'module_id')),
        slug: adminStr(pick('slug', 'slug')),
        title: adminStr(pick('title', 'title')),
        language: adminStr(pick('language', 'language'), 'javascript'),
        kind: adminStr(pick('kind', 'kind'), 'code'),
        prompt: adminStr(pick('prompt', 'prompt')),
        starterCode: adminStr(pick('starterCode', 'starter_code')),
        solution: adminStr(pick('solution', 'solution')),
        hints: pick('hints', 'hints') ?? [],
        xpReward: adminNum(pick('xpReward', 'xp_reward')),
        isPublished: Boolean(pick('isPublished', 'is_published')),
      };
    case 'challenge':
      return {
        id: adminStr(pick('id', 'id')),
        slug: adminStr(pick('slug', 'slug')),
        title: adminStr(pick('title', 'title')),
        category: adminStr(pick('category', 'category'), 'phishing'),
        difficulty: adminStr(pick('difficulty', 'difficulty'), 'beginner'),
        answerType: adminStr(pick('answerType', 'answer_type'), 'identification') as ChallengeAnswerType,
        options: (pick('options', 'options') ?? []) as ChallengeOption[],
        correctOptionId: adminStr(pick('correctOptionId', 'correct_option_id')),
        points: adminNum(pick('points', 'points')),
        prompt: adminStr(pick('prompt', 'prompt')),
        payload: pick('payload', 'payload') ?? {},
        explanation: adminStr(pick('explanation', 'explanation')),
        estimatedMinutes: adminNum(pick('estimatedMinutes', 'estimated_minutes'), 3),
        isPublished: Boolean(pick('isPublished', 'is_published')),
      };
    case 'badge':
      return {
        id: adminStr(pick('id', 'id')),
        slug: adminStr(pick('slug', 'slug')),
        title: adminStr(pick('title', 'title')),
        description: adminStr(pick('description', 'description')),
        icon: adminStr(pick('icon', 'icon'), 'award'),
        isPublished: Boolean(pick('isPublished', 'is_published')),
      };
    default:
      return data;
  }
}

function adminItemFrom(entity: string, raw: unknown): AdminContentItem {
  const data = normalizeAdminData(entity, raw);
  return {
    entity,
    contentId: adminStr(data.id),
    title: adminStr(data.title),
    status: data.isPublished ? 'published' : 'draft',
    jsonbData: data,
  };
}

function getSupabaseClient(): SupabaseClient {
  const client = getEnvSupabaseClient();
  if (!client) throw new Error('Admin website Supabase client is not configured.');
  return client;
}

export const adminService: AdminService = {
    async getDashboardStats(): Promise<AdminStats> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_dashboard_stats');
      if (error) fail('rpc.admin_dashboard_stats', error);
      const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
      if (!row) fail('rpc.admin_dashboard_stats', null);
      return {
        totalUsers: Number(row.total_users ?? 0),
        totalLessons: Number(row.total_lessons ?? 0),
        totalQuizzes: Number(row.total_quizzes ?? 0),
        totalChallenges: Number(row.total_challenges ?? 0),
        activeLearners: Number(row.active_learners ?? 0),
        completionRatePct: Number(row.completion_rate_pct ?? 0),
        pendingReviews: Number(row.pending_reviews ?? 0),
      };
    },

    async getAuditLog(limit = 20): Promise<AdminAuditEntry[]> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_get_audit_log', {
        p_limit: limit,
      });
      if (error) fail('rpc.admin_get_audit_log', error);
      const rows = (data ?? []) as AdminAuditRow[];
      return rows.map((row) => ({
        id: String(row.id),
        adminId: String(row.admin_id),
        action: String(row.action),
        entity: String(row.entity),
        entityId: String(row.entity_id),
        timestamp: String(row.timestamp),
        before: (row.before ?? null) as Record<string, unknown> | null,
        after: (row.after ?? null) as Record<string, unknown> | null,
      }));
    },

    async listContent(
      entity: string,
      status: 'all' | 'published' | 'draft' = 'all',
    ): Promise<AdminContentItem[]> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_list_content', {
        p_entity: entity,
        p_status: status,
      });
      if (error) fail('rpc.admin_list_content', error);
      const rows = (data ?? []) as AdminContentRow[];
      return rows.map((row) => ({
        entity: String(row.entity),
        contentId: String(row.content_id),
        title: String(row.title),
        status: String(row.status) === 'draft' ? 'draft' : 'published',
        jsonbData: normalizeAdminData(entity, row.jsonb_data),
      }));
    },

    async saveLesson(input: AdminContentInput): Promise<AdminContentResult> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_save_lesson', {
        p_id: input.id,
        p_module_id: input.moduleId,
        p_slug: input.slug,
        p_title: input.title,
        p_summary: input.summary,
        p_content: input.content,
        p_order_index: input.orderIndex,
        p_estimated_minutes: input.estimatedMinutes,
        p_xp_reward: input.xpReward,
        p_published: input.published,
      });
      if (error) fail('rpc.admin_save_lesson', error);
      const raw = jsonData<AdminContentResult | string>(data, 'rpc.admin_save_lesson') as AdminContentResult | string;
      const payload = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown>;
      return {
        id: String((payload.id as string | undefined) ?? input.id),
        moduleId: String((payload.module_id as string | undefined) ?? input.moduleId),
        slug: String((payload.slug as string | undefined) ?? input.slug),
        title: String((payload.title as string | undefined) ?? input.title),
        summary: String((payload.summary as string | undefined) ?? input.summary),
        content: ((payload.content as LessonBlock[] | null) ?? input.content) as LessonBlock[],
        orderIndex: Number((payload.order_index as number | undefined) ?? input.orderIndex),
        estimatedMinutes: Number((payload.estimated_minutes as number | undefined) ?? input.estimatedMinutes),
        xpReward: Number((payload.xp_reward as number | undefined) ?? input.xpReward),
        published: Boolean((payload.is_published as boolean | null | undefined) ?? input.published),
      };
    },

    async saveModule(input: AdminModuleInput): Promise<AdminContentItem> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_save_module', {
        p_id: input.id,
        p_path_id: input.pathId,
        p_slug: input.slug,
        p_title: input.title,
        p_description: input.description,
        p_icon: input.icon,
        p_order_index: input.orderIndex,
        p_xp_reward: input.xpReward,
        p_published: input.published,
      });
      if (error) fail('rpc.admin_save_module', error);
      return adminItemFrom('module', jsonData<unknown>(data, 'rpc.admin_save_module'));
    },

    async saveQuiz(input: AdminQuizInput): Promise<AdminContentItem> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_save_quiz', {
        p_id: input.id,
        p_module_id: input.moduleId,
        p_path_id: input.pathId,
        p_slug: input.slug,
        p_title: input.title,
        p_description: input.description,
        p_kind: input.kind,
        p_time_limit_seconds: input.timeLimitSeconds,
        p_pass_score: input.passScore,
        p_xp_reward: input.xpReward,
        p_published: input.published,
      });
      if (error) fail('rpc.admin_save_quiz', error);
      return adminItemFrom('quiz', jsonData<unknown>(data, 'rpc.admin_save_quiz'));
    },

    async getQuizQuestions(quizId: string): Promise<AdminQuestion[]> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_get_quiz_questions', {
        p_quiz_id: quizId,
      });
      if (error) fail('rpc.admin_get_quiz_questions', error);
      const rows = (data ?? []) as {
        id: string;
        quiz_id: string;
        type: QuestionType;
        prompt: string;
        code_snippet: string | null;
        options: string[] | null;
        points: number;
        correct_answer: string | boolean | null;
        accepted_answers: string[] | null;
        explanation: string;
      }[];
      return rows.map((row) => ({
        id: row.id,
        quizId: row.quiz_id,
        type: row.type,
        prompt: row.prompt,
        codeSnippet: row.code_snippet,
        options: row.options,
        points: row.points,
        correctAnswer: row.correct_answer,
        acceptedAnswers: row.accepted_answers,
        explanation: row.explanation ?? '',
      }));
    },

    async saveQuizQuestion(input: AdminQuestionInput): Promise<AdminQuestion> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_save_quiz_question', {
        p_id: input.id,
        p_quiz_id: input.quizId,
        p_type: input.type,
        p_prompt: input.prompt,
        p_code_snippet: input.codeSnippet,
        p_options: input.options,
        p_points: input.points,
        p_correct_answer: input.correctAnswer,
        p_accepted_answers: input.acceptedAnswers,
        p_explanation: input.explanation,
      });
      if (error) fail('rpc.admin_save_quiz_question', error);
      const row = jsonData<Record<string, unknown>>(data, 'rpc.admin_save_quiz_question');
      return {
        id: adminStr(row.id, input.id),
        quizId: adminStr(row.quiz_id, input.quizId),
        type: (row.type as QuestionType | undefined) ?? input.type,
        prompt: adminStr(row.prompt, input.prompt),
        codeSnippet: (row.code_snippet as string | null) ?? null,
        options: (row.options as string[] | null) ?? null,
        points: adminNum(row.points, input.points),
        correctAnswer:
          (row.correct_answer as string | boolean | null) ?? input.correctAnswer ?? null,
        acceptedAnswers: (row.accepted_answers as string[] | null) ?? null,
        explanation: adminStr(row.explanation, input.explanation),
      };
    },

    async saveExercise(input: AdminExerciseInput): Promise<AdminContentItem> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_save_exercise', {
        p_id: input.id,
        p_module_id: input.moduleId,
        p_slug: input.slug,
        p_title: input.title,
        p_language: input.language,
        p_prompt: input.prompt,
        p_starter_code: input.starterCode,
        p_hints: input.hints,
        p_xp_reward: input.xpReward,
        p_published: input.published,
        p_kind: input.kind ?? null,
        p_solution: input.solution ?? null,
      });
      if (error) fail('rpc.admin_save_exercise', error);
      return adminItemFrom('exercise', jsonData<unknown>(data, 'rpc.admin_save_exercise'));
    },

    async saveChallenge(input: AdminChallengeInput): Promise<AdminContentItem> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_save_challenge', {
        p_id: input.id,
        p_slug: input.slug,
        p_title: input.title,
        p_category: input.category,
        p_difficulty: input.difficulty,
        p_points: input.points,
        p_prompt: input.prompt,
        p_payload: input.payload,
        p_answer_type: input.answerType ?? 'identification',
        p_options: input.options ?? [],
        p_correct_option_id: input.correctOptionId ?? '',
        p_flag: input.flag,
        p_accepted_flags: input.acceptedFlags,
        p_explanation: input.explanation,
        p_estimated_minutes: input.estimatedMinutes,
        p_published: input.published,
      });
      if (error) fail('rpc.admin_save_challenge', error);
      return adminItemFrom('challenge', jsonData<unknown>(data, 'rpc.admin_save_challenge'));
    },

    async saveBadge(input: AdminBadgeInput): Promise<AdminContentItem> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_save_badge', {
        p_id: input.id,
        p_slug: input.slug,
        p_title: input.title,
        p_description: input.description,
        p_icon: input.icon,
        p_published: input.published,
      });
      if (error) fail('rpc.admin_save_badge', error);
      return adminItemFrom('badge', jsonData<unknown>(data, 'rpc.admin_save_badge'));
    },

    async setPublished(
      entity: AdminPublishEntity,
      id: string,
      published: boolean,
    ): Promise<AdminContentItem> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_set_published', {
        p_entity: entity,
        p_id: id,
        p_published: published,
      });
      if (error) fail('rpc.admin_set_published', error);
      return adminItemFrom(entity, jsonData<unknown>(data, 'rpc.admin_set_published'));
    },

    async listUsers(search = ''): Promise<AdminUserRow[]> {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('admin_list_users', {
        p_search: search,
      });
      if (error) fail('rpc.admin_list_users', error);
      const rows = (data ?? []) as AdminUserDataRow[];
      return rows.map((row) => ({
        id: String(row.id),
        displayName: String(row.display_name),
        level: Number(row.level),
        xp: Number(row.xp),
        streakCurrent: Number(row.streak_current),
        lessonsCompleted: Number(row.lessons_completed),
        lessonsTotal: Number(row.lessons_total),
        joinedAt: String(row.joined_at),
        deletionRequestedAt: row.deletion_requested_at ?? null,
        deletionRequestHandledAt: row.deletion_request_handled_at ?? null,
        isAdmin: Boolean(row.is_admin),
      }));
    },

    async handleDeletionRequest(userId: string): Promise<void> {
      const client = getSupabaseClient();
      const { error } = await client.rpc('admin_handle_deletion_request', {
        p_user: userId,
      });
      if (error) fail('rpc.admin_handle_deletion_request', error);
    },

    async deleteUser(userId: string): Promise<void> {
      const client = getSupabaseClient();
      const { error } = await client.rpc('admin_delete_user', {
        p_user: userId,
      });
      if (error) fail('rpc.admin_delete_user', error);
    },
};
