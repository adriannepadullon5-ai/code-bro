import type {
  AuthCredentials,
  AuthSession,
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
  Badge,
  Challenge,
  ChallengeAnswerType,
  ChallengeCategory,
  ChallengeDetail,
  ChallengeHint,
  ChallengeOption,
  ChallengePayload,
  CodeLanguage,
  Difficulty,
  Exercise,
  ExerciseKind,
  LearningModule,
  LearningPath,
  Leaderboard,
  LeaderboardOverview,
  Lesson,
  LessonBlock,
  LessonCompletionResult,
  Profile,
  ProfileUpdate,
  ProgressData,
  Quiz,
  QuizAnswer,
  QuizAttempt,
  QuizQuestion,
  QuestionType,
  SignUpInput,
  SkillLevel,
  StreakSummary,
  ThemePreference,
} from '@/types';
import { createProgression } from '@/lib/progression';
import {
  PROGRAMMING_LESSON_REQUIRED_CODE,
  PROGRAMMING_LESSON_REQUIRED_SQLSTATE,
  PROGRAMMING_PATH_ID,
  PROGRAMMING_SOLUTION_NOT_READY_CODE,
  PROGRAMMING_SOLUTION_NOT_READY_SQLSTATE,
  isProgrammingExerciseId,
} from '@/lib/programming';
import { todayIso } from '@/lib/streak';
import { levelForXp } from '@/lib/xp';

import { getSupabaseClient } from '@/services/supabase/client';

import { BackendError, type Backend } from './types';

type Row = Record<string, unknown>;

type ProfileRow = {
  id: string;
  email: string;
  display_name: string;
  initials: string;
  skill_level: SkillLevel;
  interests: string[] | null;
  xp: number;
  level: number;
  streak_current: number;
  streak_longest: number;
  last_active_on: string | null;
  theme_preference: ThemePreference;
  notifications_enabled: boolean;
  is_admin: boolean;
  nickname?: string | null;
  leaderboard_visible?: boolean | null;
  deletion_requested_at: string | null;
  created_at: string;
};

type PathRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  icon: string;
  order_index: number;
};

type ModuleRow = {
  id: string;
  path_id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  order_index: number;
  xp_reward: number;
};

type LessonRow = {
  id: string;
  module_id: string;
  slug: string;
  title: string;
  summary: string;
  content: LessonBlock[];
  order_index: number;
  estimated_minutes: number;
  xp_reward: number;
};

type QuizRow = {
  id: string;
  module_id: string | null;
  path_id: string | null;
  slug: string;
  title: string;
  description: string;
  kind: 'module' | 'path';
  time_limit_seconds: number | null;
  pass_score: number;
  xp_reward: number;
};

type QuestionRow = {
  id: string;
  quiz_id: string;
  type: QuestionType;
  prompt: string;
  code_snippet: string | null;
  options: string[] | null;
  points: number;
};

type AttemptRow = {
  id: string;
  quiz_id: string;
  user_id: string;
  started_at: string;
  completed_at: string | null;
  score: number;
  max_score: number;
  passed: boolean;
  answers: unknown;
};

type ChallengeRow = {
  id: string;
  slug: string;
  title: string;
  category: ChallengeCategory;
  difficulty: Difficulty;
  answer_type?: ChallengeAnswerType;
  points: number;
  prompt: string;
  payload: ChallengePayload;
  options?: ChallengeOption[];
  estimated_minutes: number;
};

type HintRow = {
  id: string;
  challenge_id: string;
  point_cost: number;
  hint_text: string | null;
  is_revealed: boolean;
};

const CHALLENGE_COLUMNS =
  'id, slug, title, category, difficulty, answer_type, points, prompt, payload, options, estimated_minutes';

type ExerciseRow = {
  id: string;
  module_id: string;
  slug: string;
  title: string;
  language: CodeLanguage;
  kind: ExerciseKind;
  prompt: string;
  starter_code: string;
  solution: string;
  hints: string[];
  xp_reward: number;
};

type BadgeRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
};

type LeaderboardRow = {
  rank: number;
  display_name: string;
  initials: string;
  xp: number;
  is_current_user: boolean;
};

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

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    initials: row.initials,
    skillLevel: row.skill_level,
    interests: row.interests ?? [],
    xp: row.xp,
    level: row.level,
    streakCurrent: row.streak_current,
    streakLongest: row.streak_longest,
    lastActiveOn: row.last_active_on,
    themePreference: row.theme_preference,
    notificationsEnabled: row.notifications_enabled,
    isAdmin: row.is_admin,
    nickname: row.nickname ?? null,
    leaderboardVisible: row.leaderboard_visible ?? true,
    deletionRequestedAt: row.deletion_requested_at,
    createdAt: row.created_at,
  };
}

/** Maps the shared award payload returned by every XP RPC. */
function toXpAward(payload: {
  xp_awarded?: number;
  xp?: number;
  level?: number;
  previous_level?: number;
  leveled_up?: boolean;
}) {
  return {
    xpAwarded: Number(payload.xp_awarded ?? 0),
    xp: Number(payload.xp ?? 0),
    level: Number(payload.level ?? 1),
    previousLevel: Number(payload.previous_level ?? payload.level ?? 1),
    leveledUp: Boolean(payload.leveled_up),
  };
}

function toPath(row: PathRow, modules: ModuleRow[], lessons: LessonRow[], completedLessons: string[]): LearningPath {
  const pathModules = modules.filter((module) => module.path_id === row.id);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    icon: row.icon,
    orderIndex: row.order_index,
    moduleCount: pathModules.length,
    completedModules: pathModules.filter((module) => {
      const moduleLessons = lessons.filter((lesson) => lesson.module_id === module.id);
      return (
        moduleLessons.length > 0 &&
        moduleLessons.every((lesson) => completedLessons.includes(lesson.id))
      );
    }).length,
  };
}

function toModule(
  row: ModuleRow,
  lessons: LessonRow[],
  completedLessons: string[],
  difficulty: Difficulty,
): LearningModule {
  const moduleLessons = lessons.filter((lesson) => lesson.module_id === row.id);
  const done = moduleLessons.filter((lesson) => completedLessons.includes(lesson.id)).length;
  return {
    id: row.id,
    pathId: row.path_id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    icon: row.icon,
    orderIndex: row.order_index,
    xpReward: row.xp_reward,
    difficulty,
    lessonCount: moduleLessons.length,
    completedLessons: done,
    isLocked: false,
    isCompleted: moduleLessons.length > 0 && done === moduleLessons.length,
  };
}

function toQuiz(row: QuizRow, questionCount: number): Quiz {
  return {
    id: row.id,
    moduleId: row.module_id,
    pathId: row.path_id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    kind: row.kind,
    timeLimitSeconds: row.time_limit_seconds,
    passScore: row.pass_score,
    xpReward: row.xp_reward,
    questionCount,
  };
}

function toQuestion(row: QuestionRow): QuizQuestion {
  return {
    id: row.id,
    quizId: row.quiz_id,
    type: row.type,
    prompt: row.prompt,
    codeSnippet: row.code_snippet ?? undefined,
    options: row.options ?? undefined,
    points: row.points,
  };
}

function toAttempt(row: AttemptRow): QuizAttempt {
  const raw = row.answers;
  let answers: QuizAnswer[] = [];
  if (Array.isArray(raw)) {
    answers = raw as QuizAnswer[];
  } else if (raw && typeof raw === 'object') {
    answers = Object.entries(raw as Record<string, unknown>).map(([questionId, answer]) => ({
      questionId,
      answer: answer as QuizAnswer['answer'],
    }));
  }

  return {
    id: row.id,
    quizId: row.quiz_id,
    userId: row.user_id,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    score: row.score,
    maxScore: row.max_score,
    passed: row.passed,
    answers,
  };
}

function toChallenge(
  row: ChallengeRow,
  hints: HintRow[],
  solved: boolean,
): Challenge {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    difficulty: row.difficulty,
    answerType: row.answer_type ?? 'identification',
    points: row.points,
    prompt: row.prompt,
    estimatedMinutes: row.estimated_minutes,
    isSolved: solved,
    options: (row.options ?? []).map((option) => ({ ...option })),
    hints: hints
      .filter((hint) => hint.challenge_id === row.id)
      .map(
        (hint): ChallengeHint => ({
          id: hint.id,
          text: hint.hint_text ?? '',
          pointCost: hint.point_cost,
          isRevealed: hint.is_revealed,
        }),
      ),
  };
}

function toBadge(row: BadgeRow, earnedAt: string | null): Badge {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    icon: row.icon,
    earnedAt,
  };
}

type ExerciseCheckState = {
  hints_revealed?: number;
  failed_attempts?: number;
  solution_revealed?: boolean;
};

function toExercise(row: ExerciseRow, isCompleted: boolean, check?: ExerciseCheckState): Exercise {
  const programming = isProgrammingExerciseId(row.id);
  const hints = row.hints ?? [];
  return {
    id: row.id,
    moduleId: row.module_id,
    slug: row.slug,
    title: row.title,
    language: row.language,
    kind: row.kind ?? 'code',
    prompt: row.prompt,
    starterCode: row.starter_code,
    solution: programming ? '' : row.solution ?? '',
    hints: programming ? [] : hints,
    hintCount: hints.length,
    revealedHintCount: programming ? check?.hints_revealed ?? 0 : undefined,
    solutionRevealed: programming ? check?.solution_revealed ?? false : undefined,
    failedAttempts: programming ? check?.failed_attempts ?? 0 : undefined,
    xpReward: row.xp_reward,
    isCompleted,
  };
}

async function exerciseChecks(
  userId: string,
  exerciseIds: string[],
): Promise<Map<string, ExerciseCheckState>> {
  if (exerciseIds.length === 0) return new Map();
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('exercise_submissions')
    .select('exercise_id,hints_revealed,failed_attempts,solution_revealed')
    .eq('user_id', userId)
    .in('exercise_id', exerciseIds);
  // A project that has not applied m17 yet simply has no reveal state to read.
  if (error) return new Map();
  return new Map(
    ((data ?? []) as (ExerciseCheckState & { exercise_id: string })[]).map((row) => [
      row.exercise_id,
      row,
    ]),
  );
}

async function passedExerciseIds(userId: string, exerciseIds: string[]): Promise<Set<string>> {
  if (exerciseIds.length === 0) return new Set();
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('exercise_submissions')
    .select('exercise_id')
    .eq('user_id', userId)
    .eq('passed', true)
    .in('exercise_id', exerciseIds);
  if (error) fail('exercise_submissions.select', error);
  return new Set((data ?? []).map((row: { exercise_id: string }) => row.exercise_id));
}

async function requireUserId(): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new Error('Please sign in to continue.');
  }
  return data.user.id;
}

async function fetchProfile(userId: string): Promise<Profile> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();
  if (error) fail('profiles.select', error);
  if (!data) throw new Error('Your profile could not be loaded. Please sign in again.');
  return toProfile(data);
}

async function loadContent() {
  const client = getSupabaseClient();
  const userId = await requireUserId();

  const [paths, modules, lessons, completions] = await Promise.all([
    client.from('paths').select('*').order('order_index'),
    client.from('modules').select('*').order('order_index'),
    client.from('lessons').select('*').order('order_index'),
    client.from('lesson_completions').select('lesson_id').eq('user_id', userId),
  ]);

  if (paths.error) fail('paths.select', paths.error);
  if (modules.error) fail('modules.select', modules.error);
  if (lessons.error) fail('lessons.select', lessons.error);
  if (completions.error) fail('lesson_completions.select', completions.error);

  const pathRows = (paths.data ?? []) as PathRow[];
  const moduleRows = (modules.data ?? []) as ModuleRow[];
  const lessonRows = (lessons.data ?? []) as LessonRow[];
  const completedLessons = ((completions.data ?? []) as { lesson_id: string }[]).map(
    (row) => row.lesson_id,
  );

  const progression = createProgression({
    paths: pathRows.map((row) => ({ id: row.id, orderIndex: row.order_index })),
    modules: moduleRows.map((row) => ({ id: row.id, pathId: row.path_id, orderIndex: row.order_index })),
    lessons: lessonRows.map((row) => ({
      id: row.id,
      moduleId: row.module_id,
      orderIndex: row.order_index,
    })),
    freePathIds: [PROGRAMMING_PATH_ID],
  });

  return { pathRows, moduleRows, lessonRows, completedLessons, progression };
}

async function fetchQuestions(quizId: string): Promise<QuizQuestion[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('quiz_questions')
    .select('id,quiz_id,type,prompt,code_snippet,options,points')
    .eq('quiz_id', quizId)
    .order('id');
  if (error) fail('quiz_questions.select', error);
  return ((data ?? []) as QuestionRow[]).map(toQuestion);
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

/**
 * Deployments that have not applied M15 still answer the legacy RPC. Derive a
 * reduced snapshot so the redesigned screen works without a broken state.
 */
function overviewFromLegacy(
  scope: Leaderboard['scope'],
  leaderboard: Leaderboard,
): LeaderboardOverview {
  const own = leaderboard.entries.find((entry) => entry.isCurrentUser) ?? null;
  const end = new Date();
  const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
  return {
    period_start: scope === 'weekly' ? start.toISOString() : null,
    period_end: scope === 'weekly' ? end.toISOString() : null,
    participants: leaderboard.entries.filter((entry) => entry.xp > 0).length,
    me: {
      rank: leaderboard.currentUserRank,
      xp: own?.xp ?? 0,
      level: own ? levelForXp(own.xp) : 1,
      xp_to_next: null,
      rank_change: null,
      visible: true,
    },
    entries: leaderboard.entries.map((entry) => ({
      rank: entry.rank,
      display_name: entry.displayName,
      initials: entry.initials,
      xp: entry.xp,
      level: levelForXp(entry.xp),
      rank_change: null,
      is_current_user: entry.isCurrentUser,
    })),
  };
}

export function createSupabaseBackend(): Backend {
  const backend: Backend = {
    mode: 'supabase',

    auth: {
      async getSession() {
        const client = getSupabaseClient();
        const { data } = await client.auth.getSession();
        if (!data.session) return null;
        const profile = await fetchProfile(data.session.user.id);
        const session: AuthSession = {
          profile,
          accessToken: data.session.access_token,
          expiresAt: data.session.expires_at,
        };
        return session;
      },

      async signIn(credentials: AuthCredentials) {
        const client = getSupabaseClient();
        const { data, error } = await client.auth.signInWithPassword({
          email: credentials.email.trim().toLowerCase(),
          password: credentials.password,
        });
        if (error || !data.user) fail('auth.signIn', error);
        const profile = await fetchProfile(data.user.id);
        return {
          profile,
          accessToken: data.session?.access_token,
          expiresAt: data.session?.expires_at,
        };
      },

      async signUp(input: SignUpInput) {
        const client = getSupabaseClient();
        const { data, error } = await client.auth.signUp({
          email: input.email.trim().toLowerCase(),
          password: input.password,
          options: {
            data: {
              display_name: input.displayName.trim(),
              skill_level: input.skillLevel ?? 'beginner',
              interests: input.interests ?? [],
            },
          },
        });
        if (error) fail('auth.signUp', error);
        if (!data.user) fail('auth.signUp', null);

        if (!data.session) {
          throw new Error(
            'Account created. Check your email to confirm your address, then sign in.',
          );
        }

        const profile = await fetchProfile(data.user.id);
        return {
          profile,
          accessToken: data.session.access_token,
          expiresAt: data.session.expires_at,
        };
      },

      async signOut() {
        const client = getSupabaseClient();
        const { error } = await client.auth.signOut();
        if (error) fail('auth.signOut', error);
      },

      async requestPasswordReset(email: string) {
        const client = getSupabaseClient();
        const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase());
        if (error) fail('auth.requestPasswordReset', error);
      },

      async requestAccountDeletion() {
        const client = getSupabaseClient();
        const { error } = await client.rpc('request_account_deletion');
        if (error) fail('rpc.request_account_deletion', error);
      },

      async updateProfile(update: ProfileUpdate) {
        const userId = await requireUserId();
        const client = getSupabaseClient();
        const patch: Row = {};
        if (update.displayName !== undefined) patch.display_name = update.displayName.trim();
        if (update.skillLevel !== undefined) patch.skill_level = update.skillLevel;
        if (update.interests !== undefined) patch.interests = update.interests;
        if (update.themePreference !== undefined) patch.theme_preference = update.themePreference;
        if (update.notificationsEnabled !== undefined) {
          patch.notifications_enabled = update.notificationsEnabled;
        }

        const { data, error } = await client
          .from('profiles')
          .update(patch)
          .eq('id', userId)
          .select('*')
          .single<ProfileRow>();
        if (error) fail('profiles.update', error);
        return toProfile(data);
      },
    },

    content: {
      async getVersion() {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('content_version');
        if (error) fail('rpc.content_version', error);
        return Number(data ?? 0);
      },

      async listPaths() {
        const { pathRows, moduleRows, lessonRows, completedLessons } = await loadContent();
        return pathRows
          .sort((a, b) => a.order_index - b.order_index)
          .map((row) => toPath(row, moduleRows, lessonRows, completedLessons));
      },

      async getPath(pathId: string) {
        const { pathRows, moduleRows, lessonRows, completedLessons } = await loadContent();
        const row = pathRows.find((entry) => entry.id === pathId);
        return row ? toPath(row, moduleRows, lessonRows, completedLessons) : null;
      },

      async listModules(pathId: string) {
        const { moduleRows, lessonRows, completedLessons, progression, pathRows } = await loadContent();
        const pathDifficulty = pathRows.find((row) => row.id === pathId)?.difficulty ?? 'beginner';
        return moduleRows
          .filter((module) => module.path_id === pathId)
          .sort((a, b) => a.order_index - b.order_index)
          .map((row) => {
            const base = toModule(row, lessonRows, completedLessons, pathDifficulty);
            return {
              ...base,
              isLocked: !progression.moduleUnlocked(row.id, completedLessons),
            };
          });
      },

      async getModule(moduleId: string) {
        const { moduleRows, lessonRows, completedLessons, progression, pathRows } = await loadContent();
        const row = moduleRows.find((entry) => entry.id === moduleId);
        if (!row) return null;
        const difficulty = pathRows.find((entry) => entry.id === row.path_id)?.difficulty ?? 'beginner';
        return {
          ...toModule(row, lessonRows, completedLessons, difficulty),
          isLocked: !progression.moduleUnlocked(row.id, completedLessons),
        };
      },

      async listLessons(moduleId: string) {
        const { lessonRows, completedLessons, progression } = await loadContent();
        return lessonRows
          .filter((lesson) => lesson.module_id === moduleId)
          .sort((a, b) => a.order_index - b.order_index)
          .map(
            (row): Lesson => ({
              id: row.id,
              moduleId: row.module_id,
              slug: row.slug,
              title: row.title,
              summary: row.summary,
              content: row.content,
              orderIndex: row.order_index,
              estimatedMinutes: row.estimated_minutes,
              xpReward: row.xp_reward,
              isLocked: !progression.lessonUnlocked(row.id, completedLessons),
              isCompleted: completedLessons.includes(row.id),
            }),
          );
      },

      async getLesson(lessonId: string) {
        const { lessonRows, completedLessons, progression } = await loadContent();
        const row = lessonRows.find((entry) => entry.id === lessonId);
        if (!row) return null;
        return {
          id: row.id,
          moduleId: row.module_id,
          slug: row.slug,
          title: row.title,
          summary: row.summary,
          content: row.content,
          orderIndex: row.order_index,
          estimatedMinutes: row.estimated_minutes,
          xpReward: row.xp_reward,
          isLocked: !progression.lessonUnlocked(row.id, completedLessons),
          isCompleted: completedLessons.includes(row.id),
        } satisfies Lesson;
      },

      async completeLesson(lessonId: string) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('complete_lesson', {
          p_lesson_id: lessonId,
          p_today: todayIso(),
        });
        if (error) fail('rpc.complete_lesson', error);
        const payload = jsonData<{
          xp_awarded?: number;
          xp?: number;
          level?: number;
          previous_level?: number;
          leveled_up?: boolean;
        }>(data, 'rpc.complete_lesson');
        return toXpAward(payload) satisfies LessonCompletionResult;
      },
    },

    quizzes: {
      async getQuiz(quizId: string) {
        const client = getSupabaseClient();
        const { data, error } = await client
          .from('quizzes')
          .select('*')
          .eq('id', quizId)
          .maybeSingle<QuizRow>();
        if (error) fail('quizzes.select', error);
        if (!data) return null;
        const { count } = await client
          .from('quiz_questions')
          .select('id', { count: 'exact', head: true })
          .eq('quiz_id', quizId);
        return toQuiz(data, count ?? 0);
      },

      async getQuizForModule(moduleId: string) {
        const client = getSupabaseClient();
        const { data, error } = await client
          .from('quizzes')
          .select('*')
          .eq('module_id', moduleId)
          .maybeSingle<QuizRow>();
        if (error) fail('quizzes.selectForModule', error);
        if (!data) return null;
        const { count } = await client
          .from('quiz_questions')
          .select('id', { count: 'exact', head: true })
          .eq('quiz_id', data.id);
        return toQuiz(data, count ?? 0);
      },

      async getQuestions(quizId: string) {
        return fetchQuestions(quizId);
      },

      async startAttempt(quizId: string) {
        const userId = await requireUserId();
        const client = getSupabaseClient();
        const questions = await fetchQuestions(quizId);
        const maxScore = questions.reduce((total, question) => total + question.points, 0);

        const { data, error } = await client
          .from('quiz_attempts')
          .insert({
            quiz_id: quizId,
            user_id: userId,
            max_score: maxScore,
          })
          .select('*')
          .single<AttemptRow>();
        if (error) fail('quiz_attempts.insert', error);
        return toAttempt(data);
      },

      async checkAnswer(attemptId: string, questionId: string, answer: QuizAnswer['answer']) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('check_quiz_answer', {
          p_attempt_id: attemptId,
          p_question_id: questionId,
          p_answer: answer,
        });
        if (error) fail('rpc.check_quiz_answer', error);

        const payload = jsonData<{ correct?: boolean; explanation?: string }>(
          data,
          'rpc.check_quiz_answer',
        );
        return {
          correct: Boolean(payload.correct),
          explanation: payload.explanation ?? '',
        };
      },

      async submitAttempt(attemptId: string, answers: QuizAnswer[]) {
        const client = getSupabaseClient();
        const answerMap: Record<string, unknown> = {};
        for (const answer of answers) {
          answerMap[answer.questionId] = answer.answer;
        }

        const { data, error } = await client.rpc('submit_quiz_attempt', {
          p_attempt_id: attemptId,
          p_answers: answerMap,
          p_today: todayIso(),
        });
        if (error) fail('rpc.submit_quiz_attempt', error);

        const payload = jsonData<{
          attempt: AttemptRow;
          questions: QuestionRow[];
          explanations: Record<string, string>;
          xp_awarded?: number;
          xp?: number;
          level?: number;
          previous_level?: number;
          leveled_up?: boolean;
          correct_count?: number;
          correct_by_question?: Record<string, boolean>;
        }>(data, 'rpc.submit_quiz_attempt');

        return {
          ...toXpAward(payload),
          attempt: toAttempt(payload.attempt),
          questions: payload.questions.map(toQuestion),
          explanations: payload.explanations,
          correctCount: Number(payload.correct_count ?? 0),
          correctByQuestion: payload.correct_by_question ?? {},
        };
      },
    },

    exercises: {
      async listExercises(moduleId: string) {
        const client = getSupabaseClient();
        const userId = await requireUserId();
        const { data, error } = await client
          .from('exercise_catalog')
          .select('id,module_id,slug,title,language,kind,prompt,starter_code,solution,hints,xp_reward')
          .eq('module_id', moduleId)
          .order('id');
        if (error) fail('exercises.select', error);
        const rows = (data ?? []) as ExerciseRow[];
        const [completed, checks] = await Promise.all([
          passedExerciseIds(
            userId,
            rows.map((row) => row.id),
          ),
          exerciseChecks(
            userId,
            rows.map((row) => row.id),
          ),
        ]);
        return rows.map((row) =>
          toExercise(row, completed.has(row.id), checks.get(row.id)),
        );
      },

      async getExercise(exerciseId: string) {
        const client = getSupabaseClient();
        const userId = await requireUserId();
        const { data, error } = await client
          .from('exercise_catalog')
          .select('id,module_id,slug,title,language,kind,prompt,starter_code,solution,hints,xp_reward')
          .eq('id', exerciseId)
          .maybeSingle<ExerciseRow>();
        if (error) fail('exercises.select', error);
        if (!data) return null;
        const [completed, checks] = await Promise.all([
          passedExerciseIds(userId, [data.id]),
          exerciseChecks(userId, [data.id]),
        ]);
        return toExercise(data, completed.has(data.id), checks.get(data.id));
      },

      async submitExercise(exerciseId: string, code: string, hintsUsed = 0) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('submit_exercise', {
          p_exercise_id: exerciseId,
          p_code: code,
          p_today: todayIso(),
          p_hints_used: hintsUsed,
        });
        if (error) fail('rpc.submit_exercise', error);
        const payload = jsonData<{
          passed?: boolean;
          message?: string;
          output?: string;
          xp_awarded?: number;
          xp?: number;
          level?: number;
          previous_level?: number;
          leveled_up?: boolean;
        }>(data, 'rpc.submit_exercise');
        return {
          ...toXpAward(payload),
          passed: Boolean(payload.passed),
          message: payload.message ?? '',
          output: payload.output,
        };
      },

      async revealExerciseHint(exerciseId: string) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('reveal_exercise_hint', {
          p_exercise_id: exerciseId,
        });
        if (error) fail('rpc.reveal_exercise_hint', error);
        return typeof data === 'string' ? data : '';
      },

      async revealExerciseSolution(exerciseId: string) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('reveal_exercise_solution', {
          p_exercise_id: exerciseId,
        });
        if (error) fail('rpc.reveal_exercise_solution', error);
        return typeof data === 'string' ? data : '';
      },
    },

    challenges: {
      async listChallenges() {
        const client = getSupabaseClient();
        const userId = await requireUserId();
        const [challenges, hints, solves] = await Promise.all([
          client.from('challenges').select(CHALLENGE_COLUMNS).order('points'),
          client.rpc('list_challenge_hints'),
          client.from('challenge_solves').select('challenge_id').eq('user_id', userId),
        ]);
        if (challenges.error) fail('challenges.select', challenges.error);
        if (hints.error) fail('rpc.list_challenge_hints', hints.error);
        if (solves.error) fail('challenge_solves.select', solves.error);

        const solved = new Set(
          ((solves.data ?? []) as { challenge_id: string }[]).map((row) => row.challenge_id),
        );
        const hintRows = (hints.data ?? []) as HintRow[];

        return ((challenges.data ?? []) as ChallengeRow[]).map((row) =>
          toChallenge(row, hintRows, solved.has(row.id)),
        );
      },

      async getChallenge(challengeId: string) {
        const client = getSupabaseClient();
        const userId = await requireUserId();
        const [challenge, hints, solve] = await Promise.all([
          client
            .from('challenges')
            .select(CHALLENGE_COLUMNS)
            .eq('id', challengeId)
            .maybeSingle<ChallengeRow>(),
          client.rpc('list_challenge_hints'),
          client
            .from('challenge_solves')
            .select('challenge_id')
            .eq('user_id', userId)
            .eq('challenge_id', challengeId)
            .maybeSingle(),
        ]);
        if (challenge.error) fail('challenges.selectOne', challenge.error);
        if (hints.error) fail('rpc.list_challenge_hints', hints.error);
        if (solve.error) fail('challenge_solves.selectOne', solve.error);
        if (!challenge.data) return null;

        const hintRows = (hints.data ?? []) as HintRow[];
        const solved = Boolean(solve.data);
        let explanation: string | null = null;
        if (solved) {
          const { data: text, error: explanationError } = await client.rpc(
            'get_challenge_explanation',
            { p_challenge_id: challengeId },
          );
          if (explanationError) fail('rpc.get_challenge_explanation', explanationError);
          explanation = typeof text === 'string' ? text : null;
        }
        const base = toChallenge(challenge.data, hintRows, solved);
        return {
          ...base,
          payload: challenge.data.payload,
          explanation,
        } satisfies ChallengeDetail;
      },

      async submitAnswer(challengeId: string, answer: string) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('submit_challenge_flag', {
          p_challenge_id: challengeId,
          p_flag: answer,
          p_today: todayIso(),
        });
        if (error) fail('rpc.submit_challenge_flag', error);
        const payload = jsonData<{
          correct?: boolean;
          message?: string;
          xp_awarded?: number;
          xp?: number;
          level?: number;
          previous_level?: number;
          leveled_up?: boolean;
          explanation?: string;
          throttled?: boolean;
          retry_after_seconds?: number;
        }>(data, 'rpc.submit_challenge_flag');
        return {
          ...toXpAward(payload),
          correct: Boolean(payload.correct),
          message: payload.message ?? '',
          explanation: payload.explanation,
          throttled: Boolean(payload.throttled),
          retryAfterSeconds: payload.retry_after_seconds,
        };
      },

      async submitFlag(challengeId: string, flag: string) {
        return backend.challenges.submitAnswer(challengeId, flag);
      },

      async revealHint(challengeId: string, hintId: string) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('reveal_challenge_hint', {
          p_challenge_id: challengeId,
          p_hint_id: hintId,
        });
        if (error) fail('rpc.reveal_challenge_hint', error);
        const payload = jsonData<{
          hint: { id: string; text: string; point_cost: number };
          points_spent?: number;
        }>(data, 'rpc.reveal_challenge_hint');
        return {
          hint: {
            id: payload.hint.id,
            text: payload.hint.text,
            pointCost: payload.hint.point_cost,
            isRevealed: true,
          } satisfies ChallengeHint,
          pointsSpent: Number(payload.points_spent ?? 0),
        };
      },
    },

    gamification: {
      async getProgress(): Promise<ProgressData> {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('get_progress');
        if (error) fail('rpc.get_progress', error);
        const payload = (data ?? {}) as {
          profile: ProfileRow;
          paths: PathRow[];
          modules: ModuleRow[];
          lessons: LessonRow[];
          challenges: (ChallengeRow & { is_solved: boolean; hints: HintRow[] })[];
          badges: (BadgeRow & { earned_at: string | null })[];
          activity_days: string[];
        };
        const completedLessons = payload.lessons
          .filter((lesson) => (lesson as LessonRow & { is_completed?: boolean }).is_completed)
          .map((lesson) => lesson.id);
        const progression = createProgression({
          paths: (payload.paths ?? []).map((row) => ({ id: row.id, orderIndex: row.order_index })),
          modules: (payload.modules ?? []).map((row) => ({
            id: row.id,
            pathId: row.path_id,
            orderIndex: row.order_index,
          })),
          lessons: (payload.lessons ?? []).map((row) => ({
            id: row.id,
            moduleId: row.module_id,
            orderIndex: row.order_index,
          })),
          freePathIds: [PROGRAMMING_PATH_ID],
        });
        return {
          profile: toProfile(payload.profile),
          paths: (payload.paths ?? []).map((row) =>
            toPath(row, payload.modules ?? [], payload.lessons ?? [], completedLessons),
          ),
          modules: (payload.modules ?? []).map((row) => {
            const path = (payload.paths ?? []).find((entry) => entry.id === row.path_id);
            return {
              ...toModule(row, payload.lessons ?? [], completedLessons, path?.difficulty ?? 'beginner'),
              isLocked: !progression.moduleUnlocked(row.id, completedLessons),
            };
          }),
          lessons: (payload.lessons ?? []).map(
            (row): Lesson => ({
              id: row.id,
              moduleId: row.module_id,
              slug: row.slug,
              title: row.title,
              summary: row.summary,
              content: row.content,
              orderIndex: row.order_index,
              estimatedMinutes: row.estimated_minutes,
              xpReward: row.xp_reward,
              isLocked: !progression.lessonUnlocked(row.id, completedLessons),
              isCompleted: completedLessons.includes(row.id),
            }),
          ),
          challenges: (payload.challenges ?? []).map((row) =>
            toChallenge(row, row.hints ?? [], Boolean(row.is_solved)),
          ),
          badges: (payload.badges ?? []).map((row) => toBadge(row, row.earned_at)),
          activityDays: payload.activity_days ?? [],
        };
      },

      async getProfile() {
        const userId = await requireUserId();
        return fetchProfile(userId);
      },

      async getLeaderboard(scope: Leaderboard['scope']) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('get_leaderboard', { p_scope: scope });
        if (error) fail('rpc.get_leaderboard', error);
        const rows = (data ?? []) as LeaderboardRow[];
        const entries = rows.map((row) => ({
          rank: Number(row.rank),
          displayName: row.display_name,
          initials: row.initials,
          xp: Number(row.xp),
          isCurrentUser: Boolean(row.is_current_user),
        }));
        return {
          scope,
          entries,
          currentUserRank: entries.find((entry) => entry.isCurrentUser)?.rank ?? null,
        } satisfies Leaderboard;
      },

      async getLeaderboardOverview(scope: Leaderboard['scope']) {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('get_leaderboard_overview', {
          p_scope: scope,
          p_limit: 25,
        });
        if (error) {
          const message = error.message ?? '';
          // 42883/PGRST202 mean the migration has not been applied yet. Any
          // other failure is real and must surface instead of hiding behind a
          // fallback.
          if (!/get_leaderboard_overview|42883|PGRST202/i.test(message)) {
            fail('rpc.get_leaderboard_overview', error);
          }
          return overviewFromLegacy(scope, await backend.gamification.getLeaderboard(scope));
        }
        const payload = data as LeaderboardOverview | null;
        if (!payload || !payload.me || !Array.isArray(payload.entries)) {
          fail('rpc.get_leaderboard_overview', null);
        }
        return payload;
      },

      async setLeaderboardVisibility(visible: boolean) {
        const client = getSupabaseClient();
        const { error } = await client.rpc('set_leaderboard_visibility', {
          p_visible: visible,
        });
        if (error) fail('rpc.set_leaderboard_visibility', error);
      },

      async setNickname(nickname: string) {
        const client = getSupabaseClient();
        const { error } = await client.rpc('set_nickname', { p_nickname: nickname });
        if (error) fail('rpc.set_nickname', error);
      },

      async listBadges() {
        const client = getSupabaseClient();
        const userId = await requireUserId();
        const [badges, earned] = await Promise.all([
          client.from('badges').select('*').order('id'),
          client.from('user_badges').select('badge_id,earned_at').eq('user_id', userId),
        ]);
        if (badges.error) fail('badges.select', badges.error);
        if (earned.error) fail('user_badges.select', earned.error);

        const earnedMap = new Map(
          ((earned.data ?? []) as { badge_id: string; earned_at: string }[]).map((row) => [
            row.badge_id,
            row.earned_at,
          ]),
        );
        return ((badges.data ?? []) as BadgeRow[]).map((row) =>
          toBadge(row, earnedMap.get(row.id) ?? null),
        );
      },

      async getStreak() {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('get_streak_summary', {
          p_today: todayIso(),
        });
        if (error) fail('rpc.get_streak_summary', error);
        const payload = jsonData<StreakSummary>(data, 'rpc.get_streak_summary');
        return payload;
      },
    },

      admin: {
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
      },
  };

  return backend;
}
