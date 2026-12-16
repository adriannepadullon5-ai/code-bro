import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  demoCompetitors,
  seedBadges,
  seedChallenges,
  seedExercises,
  seedLessons,
  seedModules,
  seedPaths,
  seedQuizQuestions,
  seedQuizzes,
  type SeedBadge,
  type SeedChallenge,
  type SeedExercise,
  type SeedLesson,
  type SeedModule,
  type SeedPath,
  type SeedQuiz,
  type SeedQuizQuestion,
} from '@/data/seed';
import { challengeBadges, exerciseBadges, lessonBadges, quizBadges } from '@/lib/badges';
import { normalizeOptionId } from '@/lib/challenge-answers';
import {
  HINT_FREE_BONUS_XP,
  runExercise,
  type ExerciseCheck,
} from '@/lib/exercise-runner';
import { flagHash } from '@/lib/hash';
import { sumWeeklyXp } from '@/lib/leaderboard';
import { createProgression } from '@/lib/progression';
import {
  PROGRAMMING_LESSON_REQUIRED_CODE,
  PROGRAMMING_PATH_ID,
  PROGRAMMING_SOLUTION_NOT_READY_CODE,
  isProgrammingExerciseId,
  languageFromExercise,
  PROGRAMMING_LANGUAGE_LABELS,
} from '@/lib/programming';
import { scoreQuiz, isQuizExpired, isAnswerCorrect, type AnswerMap } from '@/lib/quiz';
import {
  addDaysIso,
  advanceStreak,
  buildStreakSummary,
  todayIso,
} from '@/lib/streak';
import { applyXp, levelForXp } from '@/lib/xp';
import { env } from '@/services/env';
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
  ChallengeResult,
  Exercise,
  LearningModule,
  LearningPath,
  Leaderboard,
  LeaderboardEntry,
  LeaderboardOverview,
  Lesson,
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
  XpAward,
  XpEvent,
  XpSource,
} from '@/types';

import { BackendError, type Backend } from './types';

const STORAGE_KEY = 'codebro.demo.state.v1';
const STATE_VERSION = 1;

/** In-memory admin audit trail for demo admin writes. */
const demoAdminAuditLog: AdminAuditEntry[] = [];

type DemoUser = {
  profile: Profile;
  password: string;
  /** Demo mirror of the M15 privacy/nickname RPCs. */
  leaderboardVisible?: boolean;
  nickname?: string;
};

type DemoProgress = {
  completedLessons: string[];
  quizAttempts: QuizAttempt[];
  passedQuizzes: string[];
  solvedChallenges: string[];
  revealedHints: Record<string, string[]>;
  passedExercises: string[];
  xpEvents: XpEvent[];
  earnedBadges: string[];
  /** Local calendar dates (YYYY-MM-DD) with at least one activity. */
  activityDays: string[];
  /** Wrong flag timestamps per challenge, used for the 30-second cooldown. */
  challengeAttempts: Record<string, number[]>;
  /** Server-side exercise reveal/failure state, mirroring exercise_submissions. */
  exerciseChecks: Record<
    string,
    { hintsRevealed: number; failedAttempts: number; solutionRevealed: boolean }
  >;
};

type DemoModule = SeedModule & { isPublished: boolean };
type DemoLesson = SeedLesson & { isPublished: boolean };
type DemoQuiz = SeedQuiz & { isPublished: boolean };
type DemoExercise = SeedExercise & { isPublished: boolean };
type DemoBadge = SeedBadge & { isPublished: boolean };
/** Answer keys are hidden in the demo state too, mirroring the server. */
type DemoChallenge = Omit<SeedChallenge, 'flag' | 'acceptedFlags'> & {
  flagHash: string;
  acceptedFlagHashes: string[];
  /** Hidden answer for choice types; empty for identification. */
  correctOptionId: string;
  isPublished: boolean;
};

type DemoContent = {
  paths: SeedPath[];
  modules: DemoModule[];
  lessons: DemoLesson[];
  quizzes: DemoQuiz[];
  questions: SeedQuizQuestion[];
  exercises: DemoExercise[];
  challenges: DemoChallenge[];
  badges: DemoBadge[];
};

type DemoState = {
  version: number;
  users: Record<string, DemoUser>;
  sessionEmail: string | null;
  progress: Record<string, DemoProgress>;
  content: DemoContent;
};

function seedContent(): DemoContent {
  return {
    paths: seedPaths.map((path) => ({ ...path })),
    modules: seedModules.map((module) => ({ ...module, isPublished: true })),
    lessons: seedLessons.map((lesson) => ({ ...lesson, isPublished: true })),
    quizzes: seedQuizzes.map((quiz) => ({ ...quiz, isPublished: true })),
    questions: seedQuizQuestions.map((question) => ({ ...question })),
    exercises: seedExercises.map((exercise) => ({ ...exercise, isPublished: true })),
    challenges: seedChallenges.map((challenge) => {
      const { flag, acceptedFlags, ...rest } = challenge;
      const identification = challenge.answerType === 'identification';
      return {
        ...rest,
        flagHash: identification ? flagHash(flag) : '',
        acceptedFlagHashes: identification ? (acceptedFlags ?? []).map(flagHash) : [],
        correctOptionId: identification ? '' : flag,
        isPublished: true,
      };
    }),
    badges: seedBadges.map((badge) => ({ ...badge, isPublished: true })),
  };
}

/**
 * Demo parity for the server's content_version counter: a stable fingerprint
 * of the seeded content that changes after any admin content write.
 */
function contentFingerprint(content: DemoContent): number {
  const json = JSON.stringify(content);
  let hash = 2166136261;
  for (let index = 0; index < json.length; index += 1) {
    hash ^= json.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function emptyProgress(): DemoProgress {
  return {
    completedLessons: [],
    quizAttempts: [],
    passedQuizzes: [],
    solvedChallenges: [],
    revealedHints: {},
    passedExercises: [],
    xpEvents: [],
    earnedBadges: [],
    activityDays: [],
    challengeAttempts: {},
    exerciseChecks: {},
  };
}

/** Existing persisted demo states predate M7, so fill new fields lazily. */
function normalizeProgress(progress: DemoProgress): DemoProgress {
  progress.activityDays ??= [];
  progress.challengeAttempts ??= {};
  progress.exerciseChecks ??= {};
  return progress;
}

function initialsFrom(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) return '?';
  return parts.map((part) => part[0]!.toUpperCase()).join('');
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function nicknameOf(user: DemoUser): string {
  return user.nickname?.trim() || user.profile.nickname?.trim() || '';
}

function createSeedState(): DemoState {
  const email = normalizeEmail(env.demoEmail);
  const now = new Date().toISOString();
  const profile: Profile = {
    id: 'demo-maya',
    email,
    displayName: 'Maya Chen',
    initials: 'MC',
    skillLevel: 'beginner',
    interests: ['Phishing & scams', 'Passwords & accounts'],
    xp: 1250,
    level: levelForXp(1250),
    streakCurrent: 7,
    streakLongest: 7,
    lastActiveOn: todayIso(),
    themePreference: 'system',
    notificationsEnabled: true,
    isAdmin: true,
    nickname: 'MayaChen',
    leaderboardVisible: true,
    deletionRequestedAt: null,
    createdAt: now,
  };

  const progress = emptyProgress();
  progress.completedLessons = ['les-phish-1', 'les-phish-2'];
  progress.passedQuizzes = ['quiz-phishing'];
  progress.solvedChallenges = ['chal-web-padlock'];
  progress.earnedBadges = ['badge-first-lesson', 'badge-phish-spotter'];
  // Seven active days ending today keep the seeded 7-day streak honest.
  progress.activityDays = Array.from({ length: 7 }, (_, index) =>
    addDaysIso(todayIso(), -index),
  );
  // Weekly XP is derived from events, so seed a plausible week of activity.
  progress.xpEvents = Array.from({ length: 7 }, (_, index) => ({
    id: `xp-seed-${index + 1}`,
    userId: profile.id,
    source: 'lesson' as const,
    sourceId: null,
    amount: 60,
    createdAt: new Date(Date.now() - index * 24 * 60 * 60 * 1000).toISOString(),
  }));

  return {
    version: STATE_VERSION,
    users: {
      [email]: { profile, password: env.demoPassword, nickname: profile.nickname ?? undefined },
    },
    sessionEmail: null,
    progress: { [email]: progress },
    content: seedContent(),
  };
}

let cache: DemoState | null = null;
let loading: Promise<DemoState> | null = null;

async function persist(state: DemoState): Promise<void> {
  cache = state;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // A failed write keeps the in-memory demo state usable for this session.
  }
}

async function loadState(): Promise<DemoState> {
  if (cache) return cache;
  if (!loading) {
    loading = (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as DemoState;
          if (parsed?.version === STATE_VERSION && parsed.users && parsed.progress) {
            // Older demo states predate admin-managed content; add the seeded
            // catalog without touching user progress.
            parsed.content ??= seedContent();
            for (const progress of Object.values(parsed.progress)) {
              normalizeProgress(progress);
            }
            for (const [email, user] of Object.entries(parsed.users)) {
              user.profile.deletionRequestedAt ??= null;
              // The demo account doubles as the admin account for local demos.
              if (normalizeEmail(email) === normalizeEmail(env.demoEmail)) {
                user.profile.isAdmin = true;
              }
            }
            cache = parsed;
            return parsed;
          }
        }
      } catch {
        // Corrupt or missing state falls back to the seeded demo account.
      }
      const seeded = createSeedState();
      await persist(seeded);
      return seeded;
    })();
  }
  return loading;
}

type SessionContext = {
  email: string;
  user: DemoUser;
  progress: DemoProgress;
};

async function requireSession(state: DemoState): Promise<SessionContext> {
  if (!state.sessionEmail) {
    throw new Error('Please sign in to continue.');
  }
  const email = state.sessionEmail;
  const user = state.users[email];
  if (!user) {
    throw new Error('Your session has expired. Please sign in again.');
  }
  if (!state.progress[email]) {
    state.progress[email] = emptyProgress();
  }
  return { email, user, progress: normalizeProgress(state.progress[email]!) };
}

/**
 * Demo mirror of the server rule: every admin write and read checks the
 * `is_admin` flag itself. The UI hiding is convenience only.
 */
async function requireAdmin(state: DemoState): Promise<SessionContext> {
  const session = await requireSession(state);
  if (!session.user.profile.isAdmin) {
    throw new Error('Admin access required.');
  }
  return session;
}

function sessionFrom(user: DemoUser): AuthSession {
  return {
    profile: { ...user.profile, interests: [...user.profile.interests] },
  };
}

function copyProfile(profile: Profile): Profile {
  return { ...profile, interests: [...profile.interests] };
}

function progressionFor(content: DemoContent) {
  return createProgression({
    paths: content.paths,
    modules: content.modules,
    lessons: content.lessons,
    freePathIds: [PROGRAMMING_PATH_ID],
  });
}

function moduleCompleted(
  state: DemoState,
  moduleId: string,
  progress: DemoProgress,
): boolean {
  return progressionFor(state.content).moduleCompleted(moduleId, progress.completedLessons);
}

function moduleUnlocked(state: DemoState, moduleId: string, progress: DemoProgress): boolean {
  return progressionFor(state.content).moduleUnlocked(moduleId, progress.completedLessons);
}

function lessonUnlocked(state: DemoState, lessonId: string, progress: DemoProgress): boolean {
  return progressionFor(state.content).lessonUnlocked(lessonId, progress.completedLessons);
}

function exerciseCheck(progress: DemoProgress, exerciseId: string) {
  return (progress.exerciseChecks[exerciseId] ??= {
    hintsRevealed: 0,
    failedAttempts: 0,
    solutionRevealed: false,
  });
}

function assertProgrammingLessonCompleted(
  state: DemoState,
  progress: DemoProgress,
  exerciseId: string,
): void {
  if (!isProgrammingExerciseId(exerciseId)) return;
  const exercise = state.content.exercises.find((entry) => entry.id === exerciseId);
  const language = exercise ? languageFromExercise(exercise) : null;
  if (!language || progress.completedLessons.includes(`les-prog-${language}`)) return;
  throw new BackendError(
    PROGRAMMING_LESSON_REQUIRED_CODE,
    `Finish the ${PROGRAMMING_LANGUAGE_LABELS[language]} lesson to unlock these problems.`,
  );
}

function toLearningPath(
  state: DemoState,
  path: SeedPath,
  progress: DemoProgress,
): LearningPath {
  const modules = state.content.modules.filter((module) => module.pathId === path.id);
  const completedModules = modules.filter((module) =>
    moduleCompleted(state, module.id, progress),
  ).length;
  return {
    ...path,
    moduleCount: modules.length,
    completedModules,
  };
}

function toLearningModule(
  state: DemoState,
  module: SeedModule,
  progress: DemoProgress,
): LearningModule {
  const lessons = state.content.lessons.filter((lesson) => lesson.moduleId === module.id);
  const completedLessons = lessons.filter((lesson) =>
    progress.completedLessons.includes(lesson.id),
  ).length;
  const difficulty =
    state.content.paths.find((entry) => entry.id === module.pathId)?.difficulty ?? 'beginner';
  return {
    ...module,
    lessonCount: lessons.length,
    completedLessons,
    difficulty,
    isLocked: !moduleUnlocked(state, module.id, progress),
    isCompleted: lessons.length > 0 && completedLessons === lessons.length,
  };
}

function toLesson(state: DemoState, lesson: SeedLesson, progress: DemoProgress): Lesson {
  return {
    ...lesson,
    content: lesson.content,
    isLocked: !lessonUnlocked(state, lesson.id, progress),
    isCompleted: progress.completedLessons.includes(lesson.id),
  };
}

function publicQuestion(question: SeedQuizQuestion): QuizQuestion {
  return {
    id: question.id,
    quizId: question.quizId,
    type: question.type,
    prompt: question.prompt,
    codeSnippet: question.codeSnippet,
    options: question.options,
    points: question.points,
  };
}

function toQuiz(state: DemoState, quiz: SeedQuiz): Quiz {
  return {
    ...quiz,
    questionCount: state.content.questions.filter((question) => question.quizId === quiz.id).length,
  };
}

function toExercise(state: DemoState, exercise: SeedExercise, progress: DemoProgress): Exercise {
  const programming = isProgrammingExerciseId(exercise.id);
  const check = progress.exerciseChecks[exercise.id];
  return {
    id: exercise.id,
    moduleId: exercise.moduleId,
    slug: exercise.slug,
    title: exercise.title,
    language: exercise.language,
    kind: exercise.kind,
    prompt: exercise.prompt,
    starterCode: exercise.starterCode,
    solution: programming ? '' : exercise.solution,
    hints: programming ? [] : [...exercise.hints],
    hintCount: exercise.hints.length,
    revealedHintCount: programming ? check?.hintsRevealed ?? 0 : undefined,
    solutionRevealed: programming ? check?.solutionRevealed ?? false : undefined,
    failedAttempts: programming ? check?.failedAttempts ?? 0 : undefined,
    xpReward: exercise.xpReward,
    isCompleted: progress.passedExercises.includes(exercise.id),
  };
}

function toChallenge(challenge: DemoChallenge, progress: DemoProgress): Challenge {
  const revealed = progress.revealedHints[challenge.id] ?? [];
  return {
    id: challenge.id,
    slug: challenge.slug,
    title: challenge.title,
    category: challenge.category,
    difficulty: challenge.difficulty,
    answerType: challenge.answerType,
    points: challenge.points,
    prompt: challenge.prompt,
    estimatedMinutes: challenge.estimatedMinutes,
    isSolved: progress.solvedChallenges.includes(challenge.id),
    options: challenge.options.map((option) => ({ ...option })),
    hints: challenge.hints.map((hint) => ({
      id: hint.id,
      // Unrevealed hint text never leaves the backend; only the price is public.
      text: revealed.includes(hint.id) ? hint.text : '',
      pointCost: hint.pointCost,
      isRevealed: revealed.includes(hint.id),
    })),
  };
}

function toChallengeDetail(challenge: DemoChallenge, progress: DemoProgress): ChallengeDetail {
  const isSolved = progress.solvedChallenges.includes(challenge.id);
  return {
    ...toChallenge(challenge, progress),
    payload: challenge.payload,
    // The explanation is earned by solving, never leaked before that.
    explanation: isSolved ? challenge.explanation : null,
  };
}

function addXpEvent(
  progress: DemoProgress,
  userId: string,
  source: XpSource,
  sourceId: string | null,
  amount: number,
): void {
  progress.xpEvents.push({
    id: `xp-${Date.now()}-${progress.xpEvents.length + 1}`,
    userId,
    source,
    sourceId,
    amount,
    createdAt: new Date().toISOString(),
  });
}

function awardXp(
  profile: Profile,
  progress: DemoProgress,
  amount: number,
  source: XpSource,
  sourceId: string | null,
): XpAward {
  const previousXp = profile.xp;
  const previousLevel = profile.level;
  const result = applyXp(profile.xp, amount);
  profile.xp = result.xp;
  profile.level = result.level;

  // Only the applied delta is recorded, so clamping at zero cannot create
  // phantom negative events or inflate the weekly leaderboard.
  const applied = result.xp - previousXp;
  if (applied !== 0) {
    addXpEvent(progress, profile.id, source, sourceId, applied);
  }

  return {
    xpAwarded: applied,
    xp: result.xp,
    level: result.level,
    previousLevel,
    leveledUp: result.level > previousLevel,
  };
}

function currentAward(profile: Profile): XpAward {
  return {
    xpAwarded: 0,
    xp: profile.xp,
    level: profile.level,
    previousLevel: profile.level,
    leveledUp: false,
  };
}

function touchStreak(profile: Profile, progress: DemoProgress, today = todayIso()): void {
  if (!progress.activityDays.includes(today)) {
    progress.activityDays.push(today);
  }
  const result = advanceStreak(
    {
      streakCurrent: profile.streakCurrent,
      streakLongest: profile.streakLongest,
      lastActiveOn: profile.lastActiveOn,
    },
    today,
  );
  profile.streakCurrent = result.streakCurrent;
  profile.streakLongest = result.streakLongest;
  profile.lastActiveOn = result.lastActiveOn;
}

function grantBadges(progress: DemoProgress, badgeIds: readonly string[]): void {
  for (const badgeId of badgeIds) {
    if (!progress.earnedBadges.includes(badgeId)) {
      progress.earnedBadges.push(badgeId);
    }
  }
}

function findQuiz(state: DemoState, quizId: string): DemoQuiz {
  const quiz = state.content.quizzes.find((entry) => entry.id === quizId);
  if (!quiz) throw new Error('That quiz does not exist.');
  return quiz;
}

function normalizeFlag(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function requireText(value: string | null | undefined, message: string): void {
  if (!value || !value.trim()) throw new Error(message);
}

/** Challenge rows never expose answer keys to the audit log or learner reads. */
function sanitizeChallenge(challenge: DemoChallenge): Record<string, unknown> {
  const {
    flagHash: _hash,
    acceptedFlagHashes: _hashes,
    correctOptionId: _correct,
    ...rest
  } = challenge;
  return { ...rest };
}

/** Admin-only projection: hash keys stay hidden, but the editor needs the option id. */
function adminChallengeData(challenge: DemoChallenge): Record<string, unknown> {
  const { flagHash: _hash, acceptedFlagHashes: _hashes, ...rest } = challenge;
  return { ...rest };
}

type AdminRow = {
  id: string;
  title: string;
  published: boolean;
  data: Record<string, unknown>;
};

function adminRows(state: DemoState, entity: string): AdminRow[] {
  switch (entity) {
    case 'module':
      return state.content.modules.map((row) => ({
        id: row.id,
        title: row.title,
        published: row.isPublished,
        data: { ...row },
      }));
    case 'lesson':
      return state.content.lessons.map((row) => ({
        id: row.id,
        title: row.title,
        published: row.isPublished,
        data: { ...row },
      }));
    case 'quiz':
      return state.content.quizzes.map((row) => ({
        id: row.id,
        title: row.title,
        published: row.isPublished,
        data: { ...row },
      }));
    case 'exercise':
      return state.content.exercises.map((row) => ({
        id: row.id,
        title: row.title,
        published: row.isPublished,
        data: { ...row },
      }));
    case 'challenge':
      return state.content.challenges.map((row) => ({
        id: row.id,
        title: row.title,
        published: row.isPublished,
        data: adminChallengeData(row),
      }));
    case 'badge':
      return state.content.badges.map((row) => ({
        id: row.id,
        title: row.title,
        published: row.isPublished,
        data: { ...row },
      }));
    default:
      throw new Error(`Unknown content entity: ${entity}`);
  }
}

function adminItem(
  entity: string,
  id: string,
  title: string,
  published: boolean,
  data: Record<string, unknown>,
): AdminContentItem {
  return {
    entity,
    contentId: id,
    title,
    status: published ? 'published' : 'draft',
    jsonbData: data,
  };
}

function setPublishedFlag(
  state: DemoState,
  entity: AdminPublishEntity,
  id: string,
  published: boolean,
): void {
  const apply = (rows: { id: string; isPublished: boolean }[]) => {
    const row = rows.find((entry) => entry.id === id);
    if (row) row.isPublished = published;
  };
  switch (entity) {
    case 'module':
      apply(state.content.modules);
      return;
    case 'lesson':
      apply(state.content.lessons);
      return;
    case 'quiz':
      apply(state.content.quizzes);
      return;
    case 'exercise':
      apply(state.content.exercises);
      return;
    case 'challenge':
      apply(state.content.challenges);
      return;
    case 'badge':
      apply(state.content.badges);
      return;
  }
}

function pushAudit(
  user: DemoUser,
  action: string,
  entity: string,
  entityId: string,
  before: unknown,
  after: unknown,
): void {
  demoAdminAuditLog.unshift({
    id: `audit-${Date.now()}-${demoAdminAuditLog.length + 1}`,
    adminId: user.profile.id,
    action,
    entity,
    entityId,
    timestamp: new Date().toISOString(),
    before: (before as Record<string, unknown> | null) ?? null,
    after: (after as Record<string, unknown> | null) ?? null,
  });
}

export function createDemoBackend(): Backend {
  if (!env.demoEmail || !env.demoPassword) {
    throw new Error(
      'Demo mode requires EXPO_PUBLIC_DEMO_EMAIL and EXPO_PUBLIC_DEMO_PASSWORD.',
    );
  }

  const backend: Backend = {
    mode: 'demo',
    auth: {
      async getSession() {
        const state = await loadState();
        if (!state.sessionEmail) return null;
        const user = state.users[state.sessionEmail];
        return user ? sessionFrom(user) : null;
      },

      async signIn(credentials: AuthCredentials) {
        const state = await loadState();
        const email = normalizeEmail(credentials.email);
        if (!email || !credentials.password) {
          throw new Error('Enter your email and password.');
        }
        const user = state.users[email];
        if (!user || user.password !== credentials.password) {
          throw new Error('Incorrect email or password.');
        }
        state.sessionEmail = email;
        await persist(state);
        return sessionFrom(user);
      },

      async signUp(input: SignUpInput) {
        const state = await loadState();
        const email = normalizeEmail(input.email);
        const displayName = input.displayName.trim();

        if (!displayName) throw new Error('Enter your full name.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          throw new Error('Enter a valid email address.');
        }
        if (input.password.length < 12) {
          throw new Error('Use at least 12 characters for your password.');
        }
        if (state.users[email]) {
          throw new Error('An account with this email already exists. Try signing in.');
        }

        const now = new Date().toISOString();
        const profile: Profile = {
          id: `demo-${Date.now()}`,
          email,
          displayName,
          initials: initialsFrom(displayName),
          skillLevel: input.skillLevel ?? 'beginner',
          interests: input.interests ?? [],
          xp: 0,
          level: 1,
          streakCurrent: 0,
          streakLongest: 0,
          lastActiveOn: null,
          themePreference: 'system',
          notificationsEnabled: true,
          isAdmin: false,
          deletionRequestedAt: null,
          createdAt: now,
        };

        state.users[email] = { profile, password: input.password };
        state.progress[email] = emptyProgress();
        state.sessionEmail = email;
        await persist(state);
        return sessionFrom(state.users[email]!);
      },

      async signOut() {
        const state = await loadState();
        state.sessionEmail = null;
        await persist(state);
      },

      async requestPasswordReset(email: string) {
        // Never reveal whether an address exists.
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email))) {
          throw new Error('Enter a valid email address.');
        }
      },

      async requestAccountDeletion() {
        const state = await loadState();
        const { user } = await requireSession(state);
        // Demo-only: record the request locally. A real deployment would queue
        // the deletion for the support team; no data is erased automatically.
        user.profile.deletionRequestedAt = new Date().toISOString();
        await persist(state);
      },

      async updateProfile(update: ProfileUpdate) {
        const state = await loadState();
        const { user } = await requireSession(state);
        const profile = user.profile;

        if (update.displayName !== undefined) {
          const name = update.displayName.trim();
          if (!name) throw new Error('Your name cannot be empty.');
          profile.displayName = name;
          profile.initials = initialsFrom(name);
        }
        if (update.skillLevel !== undefined) profile.skillLevel = update.skillLevel;
        if (update.interests !== undefined) profile.interests = [...update.interests];
        if (update.themePreference !== undefined) profile.themePreference = update.themePreference;
        if (update.notificationsEnabled !== undefined) {
          profile.notificationsEnabled = update.notificationsEnabled;
        }

        await persist(state);
        return copyProfile(profile);
      },
    },

    content: {
      async getVersion() {
        const state = await loadState();
        return contentFingerprint(state.content);
      },

      async listPaths() {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return [...state.content.paths]
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((path) => toLearningPath(state, path, progress));
      },

      async getPath(pathId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const path = state.content.paths.find((entry) => entry.id === pathId);
        return path ? toLearningPath(state, path, progress) : null;
      },

      async listModules(pathId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return state.content.modules
          .filter((module) => module.pathId === pathId && module.isPublished)
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((module) => toLearningModule(state, module, progress));
      },

      async getModule(moduleId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const module = state.content.modules.find(
          (entry) => entry.id === moduleId && entry.isPublished,
        );
        return module ? toLearningModule(state, module, progress) : null;
      },

      async listLessons(moduleId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return state.content.lessons
          .filter((lesson) => lesson.moduleId === moduleId && lesson.isPublished)
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((lesson) => toLesson(state, lesson, progress));
      },

      async getLesson(lessonId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const lesson = state.content.lessons.find(
          (entry) => entry.id === lessonId && entry.isPublished,
        );
        return lesson ? toLesson(state, lesson, progress) : null;
      },

      async completeLesson(lessonId: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const lesson = state.content.lessons.find(
          (entry) => entry.id === lessonId && entry.isPublished,
        );
        if (!lesson) throw new Error('That lesson does not exist.');
        if (!lessonUnlocked(state, lessonId, progress)) {
          throw new Error('Finish the previous lesson to unlock this one.');
        }
        if (progress.completedLessons.includes(lessonId)) {
          return currentAward(user.profile);
        }

        progress.completedLessons.push(lessonId);
        touchStreak(user.profile, progress);
        const award = awardXp(user.profile, progress, lesson.xpReward, 'lesson', lessonId);
        grantBadges(
          progress,
          lessonBadges({
            moduleCompleted: moduleCompleted(state, lesson.moduleId, progress),
            streakCurrent: user.profile.streakCurrent,
            moduleId: lesson.moduleId,
          }),
        );
        await persist(state);
        return award;
      },
    },

    quizzes: {
      async getQuiz(quizId: string) {
        const state = await loadState();
        const quiz = state.content.quizzes.find(
          (entry) => entry.id === quizId && entry.isPublished,
        );
        return quiz ? toQuiz(state, quiz) : null;
      },

      async getQuizForModule(moduleId: string) {
        const state = await loadState();
        const quiz = state.content.quizzes.find(
          (entry) => entry.moduleId === moduleId && entry.isPublished,
        );
        return quiz ? toQuiz(state, quiz) : null;
      },

      async getQuestions(quizId: string) {
        const state = await loadState();
        return state.content.questions
          .filter((question) => question.quizId === quizId)
          .map(publicQuestion);
      },

      async startAttempt(quizId: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const quiz = findQuiz(state, quizId);

        if (quiz.moduleId && !moduleUnlocked(state, quiz.moduleId, progress)) {
          throw new Error('Finish the previous module to unlock this quiz.');
        }

        const questions = state.content.questions.filter((question) => question.quizId === quizId);
        const attempt: QuizAttempt = {
          id: `attempt-${Date.now()}-${progress.quizAttempts.length + 1}`,
          quizId,
          userId: user.profile.id,
          startedAt: new Date().toISOString(),
          completedAt: null,
          score: 0,
          maxScore: questions.reduce((total, question) => total + question.points, 0),
          passed: false,
          answers: [],
        };

        progress.quizAttempts.push(attempt);
        await persist(state);
        return { ...attempt, answers: [] };
      },

      async checkAnswer(attemptId: string, questionId: string, answer: QuizAnswer['answer']) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const attempt = progress.quizAttempts.find((entry) => entry.id === attemptId);
        if (!attempt) throw new Error('That quiz attempt was not found.');
        if (attempt.completedAt) throw new Error('This quiz attempt was already submitted.');

        const question = state.content.questions.find(
          (entry) => entry.id === questionId && entry.quizId === attempt.quizId,
        );
        if (!question) throw new Error('That question does not belong to this quiz.');

        const result: QuizAnswerCheck = {
          correct: isAnswerCorrect(question, answer),
          explanation: question.explanation,
        };
        return result;
      },

      async submitAttempt(attemptId: string, answers: QuizAnswer[]) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const attempt = progress.quizAttempts.find((entry) => entry.id === attemptId);
        if (!attempt) throw new Error('That quiz attempt was not found.');
        if (attempt.completedAt) throw new Error('This quiz attempt was already submitted.');

        const quiz = findQuiz(state, attempt.quizId);
        const questions = state.content.questions.filter(
          (question) => question.quizId === attempt.quizId,
        );

        const answerMap: AnswerMap = {};
        for (const answer of answers) {
          answerMap[answer.questionId] = answer.answer as AnswerMap[string];
        }

        const score = scoreQuiz(questions, answerMap, quiz.passScore);
        const passed = isQuizExpired(quiz.timeLimitSeconds, attempt.startedAt)
          ? false
          : score.passed;
        const firstPass = passed && !progress.passedQuizzes.includes(quiz.id);

        attempt.completedAt = new Date().toISOString();
        attempt.score = score.score;
        attempt.maxScore = score.maxScore;
        attempt.passed = passed;
        attempt.answers = answers;

        touchStreak(user.profile, progress);

        let award = currentAward(user.profile);
        if (firstPass) {
          progress.passedQuizzes.push(quiz.id);
          award = awardXp(user.profile, progress, quiz.xpReward, 'quiz', quiz.id);
        }
        grantBadges(
          progress,
          quizBadges({
            quizId: quiz.id,
            passed,
            percentage: score.percentage,
            alreadyPassed: !firstPass,
            streakCurrent: user.profile.streakCurrent,
          }),
        );

        const explanations: Record<string, string> = {};
        const correctByQuestion: Record<string, boolean> = {};
        for (const question of questions) {
          explanations[question.id] = question.explanation;
        }
        for (const entry of score.results) {
          correctByQuestion[entry.questionId] = entry.correct;
        }

        await persist(state);

        const result: QuizResult = {
          ...award,
          attempt: { ...attempt, answers: [...attempt.answers] },
          questions: questions.map(publicQuestion),
          explanations,
          correctCount: score.correctCount,
          correctByQuestion,
        };
        return result;
      },
    },

    exercises: {
      async listExercises(moduleId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return state.content.exercises
          .filter((exercise) => exercise.moduleId === moduleId && exercise.isPublished)
          .map((exercise) => toExercise(state, exercise, progress));
      },

      async getExercise(exerciseId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const exercise = state.content.exercises.find(
          (entry) => entry.id === exerciseId && entry.isPublished,
        );
        return exercise ? toExercise(state, exercise, progress) : null;
      },

      async submitExercise(exerciseId: string, code: string, hintsUsed = 0) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const exercise = state.content.exercises.find(
          (entry) => entry.id === exerciseId && entry.isPublished,
        );
        if (!exercise) throw new Error('That exercise does not exist.');
        assertProgrammingLessonCompleted(state, progress, exerciseId);

        const programming = isProgrammingExerciseId(exerciseId);
        const check = programming ? exerciseCheck(progress, exerciseId) : null;
        const effectiveHints = check?.hintsRevealed ?? hintsUsed;
        const bonus = effectiveHints === 0 ? HINT_FREE_BONUS_XP : 0;
        const totalXp = exercise.xpReward + bonus;
        const result: ExerciseCheck = runExercise({
          validator: exercise.validator,
          code,
          xpReward: totalXp,
          kind: exercise.kind,
          solution: exercise.solution,
        });
        if (!result.passed) {
          if (check) {
            check.failedAttempts += 1;
            await persist(state);
          }
          return { ...result, ...currentAward(user.profile) };
        }

        if (progress.passedExercises.includes(exerciseId)) {
          return {
            ...result,
            ...currentAward(user.profile),
            message: 'Already completed — no extra XP this time.',
          };
        }

        progress.passedExercises.push(exerciseId);
        touchStreak(user.profile, progress);
        const award = awardXp(user.profile, progress, totalXp, 'exercise', exerciseId);
        grantBadges(
          progress,
          exerciseBadges({
            streakCurrent: user.profile.streakCurrent,
            solvedExerciseIds: progress.passedExercises,
            exercises: state.content.exercises,
          }),
        );
        await persist(state);
        return { ...result, ...award };
      },

      async revealExerciseHint(exerciseId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const exercise = state.content.exercises.find(
          (entry) => entry.id === exerciseId && entry.isPublished,
        );
        if (!exercise) throw new Error('That exercise does not exist.');
        assertProgrammingLessonCompleted(state, progress, exerciseId);
        if (!isProgrammingExerciseId(exerciseId)) return exercise.hints[0] ?? '';

        const check = exerciseCheck(progress, exerciseId);
        const hint = exercise.hints[check.hintsRevealed];
        if (hint === undefined) throw new Error('No more hints for this problem.');
        check.hintsRevealed += 1;
        await persist(state);
        return hint;
      },

      async revealExerciseSolution(exerciseId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const exercise = state.content.exercises.find(
          (entry) => entry.id === exerciseId && entry.isPublished,
        );
        if (!exercise) throw new Error('That exercise does not exist.');
        assertProgrammingLessonCompleted(state, progress, exerciseId);
        if (!isProgrammingExerciseId(exerciseId)) return exercise.solution;

        const check = exerciseCheck(progress, exerciseId);
        if (check.failedAttempts < 3) {
          throw new BackendError(
            PROGRAMMING_SOLUTION_NOT_READY_CODE,
            'Check your answer three times before revealing the solution.',
          );
        }
        check.solutionRevealed = true;
        await persist(state);
        return exercise.solution;
      },
    },

    challenges: {
      async listChallenges() {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return state.content.challenges
          .filter((challenge) => challenge.isPublished)
          .map((challenge) => toChallenge(challenge, progress));
      },

      async getChallenge(challengeId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const challenge = state.content.challenges.find(
          (entry) => entry.id === challengeId && entry.isPublished,
        );
        return challenge ? toChallengeDetail(challenge, progress) : null;
      },

      async submitAnswer(challengeId: string, answer: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const challenge = state.content.challenges.find(
          (entry) => entry.id === challengeId && entry.isPublished,
        );
        if (!challenge) throw new Error('That challenge does not exist.');

        if (progress.solvedChallenges.includes(challengeId)) {
          return {
            ...currentAward(user.profile),
            correct: true,
            message: 'Already solved — nice work.',
            explanation: challenge.explanation,
          } satisfies ChallengeResult;
        }

        // Five wrong guesses put the challenge on a rolling 30-second cooldown.
        const wrongAt = progress.challengeAttempts[challengeId] ?? [];
        if (wrongAt.length >= 5) {
          const elapsed = (Date.now() - wrongAt[wrongAt.length - 1]!) / 1000;
          if (elapsed < 30) {
            const retryAfterSeconds = Math.ceil(30 - elapsed);
            return {
              ...currentAward(user.profile),
              correct: false,
              message: `Too many wrong guesses. Try again in ${retryAfterSeconds}s.`,
              throttled: true,
              retryAfterSeconds,
            } satisfies ChallengeResult;
          }
        }

        let match = false;
        if (challenge.answerType === 'identification') {
          const given = normalizeFlag(answer);
          const accepted = [challenge.flagHash, ...challenge.acceptedFlagHashes];
          match = Boolean(given) && accepted.includes(flagHash(given));
        } else {
          // Choice answers are opaque option ids. Option labels are never a
          // valid answer, even when the label text equals the old flag.
          const given = normalizeOptionId(answer);
          match = Boolean(given) && given === normalizeOptionId(challenge.correctOptionId);
        }

        if (!match) {
          progress.challengeAttempts[challengeId] = [...wrongAt, Date.now()];
          await persist(state);
          return {
            ...currentAward(user.profile),
            correct: false,
            message: 'Not quite. Re-read the evidence and try again.',
          } satisfies ChallengeResult;
        }

        progress.solvedChallenges.push(challengeId);
        touchStreak(user.profile, progress);
        const award = awardXp(user.profile, progress, challenge.points, 'challenge', challengeId);
        grantBadges(progress, challengeBadges(user.profile.streakCurrent));
        await persist(state);

        return {
          ...award,
          correct: true,
          message: `Answer accepted. +${award.xpAwarded} XP`,
          explanation: challenge.explanation,
        } satisfies ChallengeResult;
      },

      async submitFlag(challengeId: string, flag: string) {
        return backend.challenges.submitAnswer(challengeId, flag);
      },

      async revealHint(challengeId: string, hintId: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const challenge = state.content.challenges.find(
          (entry) => entry.id === challengeId && entry.isPublished,
        );
        if (!challenge) throw new Error('That challenge does not exist.');
        const hint = challenge.hints.find((entry) => entry.id === hintId);
        if (!hint) throw new Error('That hint does not exist.');

        const revealed = progress.revealedHints[challengeId] ?? [];
        const alreadyRevealed = revealed.includes(hintId);

        if (!alreadyRevealed) {
          if (user.profile.xp < hint.pointCost) {
            throw new Error(
              `You need at least ${hint.pointCost} XP to reveal this hint. Keep earning XP first.`,
            );
          }
          progress.revealedHints[challengeId] = [...revealed, hintId];
          awardXp(user.profile, progress, -hint.pointCost, 'challenge', challengeId);
          await persist(state);
        }

        return {
          hint: {
            id: hint.id,
            text: hint.text,
            pointCost: hint.pointCost,
            isRevealed: true,
          },
          pointsSpent: alreadyRevealed ? 0 : hint.pointCost,
        };
      },
    },

    gamification: {
      async getProgress(): Promise<ProgressData> {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const paths = [...state.content.paths]
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((path) => toLearningPath(state, path, progress));
        const modules = [...state.content.modules]
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .filter((module) => module.isPublished)
          .map((module) => toLearningModule(state, module, progress));
        const lessons = [...state.content.lessons]
          .filter((lesson) => lesson.isPublished)
          .map((lesson) => toLesson(state, lesson, progress));
        const challenges = state.content.challenges
          .filter((challenge) => challenge.isPublished)
          .map((challenge) => toChallenge(challenge, progress));
        const badges = seedBadges.map((badge) => ({
          ...badge,
          earnedAt: progress.earnedBadges.includes(badge.id) ? new Date().toISOString() : null,
        }));
        return {
          profile: copyProfile(user.profile),
          paths,
          modules,
          lessons,
          challenges,
          badges,
          activityDays: [...progress.activityDays],
        };
      },

      async getProfile() {
        const state = await loadState();
        const { user } = await requireSession(state);
        return copyProfile(user.profile);
      },

      async getLeaderboardOverview(scope: Leaderboard['scope']): Promise<LeaderboardOverview> {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const weeklyXp = sumWeeklyXp(progress.xpEvents);
        const ownXp = scope === 'weekly' ? weeklyXp : user.profile.xp;
        const ownName = nicknameOf(user) || user.profile.displayName;

        const sorted = [
          ...demoCompetitors.map((entry) => ({
            displayName: entry.displayName as string,
            initials: entry.initials as string,
            xp: scope === 'weekly' ? entry.weeklyXp : entry.xp,
            isCurrentUser: false,
          })),
          {
            displayName: ownName,
            initials: initialsFrom(ownName),
            xp: ownXp,
            isCurrentUser: true,
          },
        ].sort((a, b) => b.xp - a.xp || a.displayName.localeCompare(b.displayName));
        const rows = sorted.map((entry) => ({
          ...entry,
          // Competition ranking, matching the SQL overview (1, 2, 2, 4).
          rank: 1 + sorted.filter((other) => other.xp > entry.xp).length,
        }));

        const ownRow = rows.find((entry) => entry.isCurrentUser)!;
        const better = rows.find((entry) => entry.xp > ownRow.xp && entry.displayName !== ownRow.displayName);
        const end = new Date();
        const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
        return {
          period_start: scope === 'weekly' ? start.toISOString() : null,
          period_end: scope === 'weekly' ? end.toISOString() : null,
          participants: rows.filter((entry) => entry.xp > 0).length,
          me: {
            rank: ownRow.xp > 0 ? ownRow.rank : null,
            xp: ownXp,
            level: levelForXp(ownXp),
            xp_to_next: better ? better.xp - ownRow.xp : null,
            rank_change: ownRow.xp > 0 ? 1 : null,
            visible: user.leaderboardVisible !== false,
          },
          entries: rows.map((entry, index) => ({
            rank: entry.rank,
            display_name: entry.displayName,
            initials: entry.initials,
            xp: entry.xp,
            level: levelForXp(entry.xp),
            rank_change: entry.isCurrentUser ? 1 : index % 2 === 0 ? 0 : -1,
            is_current_user: entry.isCurrentUser,
          })),
        };
      },

      async setLeaderboardVisibility(visible: boolean) {
        const state = await loadState();
        const { user } = await requireSession(state);
        user.leaderboardVisible = visible;
        user.profile.leaderboardVisible = visible;
        await persist(state);
      },

      async setNickname(nickname: string) {
        const state = await loadState();
        const { user } = await requireSession(state);
        const value = nickname.trim();
        if (!/^[A-Za-z0-9_-]{3,20}$/.test(value)) {
          throw new Error('Username must be 3 to 20 characters: letters, numbers, _ or -.');
        }
        const taken = Object.entries(state.users).some(
          ([email, entry]) =>
            email !== state.sessionEmail &&
            nicknameOf(entry).toLowerCase() === value.toLowerCase(),
        );
        if (taken) throw new Error('Username is already taken.');
        user.nickname = value;
        user.profile.nickname = value;
        await persist(state);
      },

      async getLeaderboard(scope: Leaderboard['scope']) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const me = user.profile;

        const weeklyXp = sumWeeklyXp(progress.xpEvents);

        const entries: LeaderboardEntry[] = [
          ...demoCompetitors.map((entry) => ({
            rank: 0,
            displayName: entry.displayName,
            initials: entry.initials,
            xp: scope === 'weekly' ? entry.weeklyXp : entry.xp,
            isCurrentUser: false,
          })),
          {
            rank: 0,
            displayName: nicknameOf(user) || me.displayName,
            initials: me.initials,
            // Weekly is the sum of xp_events in the last seven days, never the
            // lifetime profile XP (same rule as the SQL leaderboard).
            xp: scope === 'weekly' ? weeklyXp : me.xp,
            isCurrentUser: true,
          },
        ]
          .sort((a, b) => b.xp - a.xp || a.displayName.localeCompare(b.displayName))
          .map((entry, index) => ({ ...entry, rank: index + 1 }));

        const currentUserRank = entries.find((entry) => entry.isCurrentUser)?.rank ?? null;

        return { scope, entries, currentUserRank } satisfies Leaderboard;
      },

      async listBadges() {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const now = new Date().toISOString();
        return seedBadges.map(
          (badge): Badge => ({
            ...badge,
            earnedAt: progress.earnedBadges.includes(badge.id) ? now : null,
          }),
        );
      },

      async getStreak() {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        return buildStreakSummary(
          {
            streakCurrent: user.profile.streakCurrent,
            streakLongest: user.profile.streakLongest,
            lastActiveOn: user.profile.lastActiveOn,
          },
          progress.activityDays,
        ) satisfies StreakSummary;
      },
    },

      admin: {
        async getDashboardStats(): Promise<AdminStats> {
          const state = await loadState();
          await requireAdmin(state);
          const totalUsers = Object.keys(state.users).length;
          const learnerIds = new Set<string>();
          for (const progress of Object.values(state.progress)) {
            for (const event of progress.xpEvents) {
              learnerIds.add(event.userId);
            }
          }
          const learnersWithProgress = Object.values(state.progress).filter(
            (progress) => (progress.completedLessons?.length ?? 0) > 0,
          ).length;
          const drafts =
            state.content.modules.filter((row) => !row.isPublished).length +
            state.content.lessons.filter((row) => !row.isPublished).length +
            state.content.quizzes.filter((row) => !row.isPublished).length +
            state.content.challenges.filter((row) => !row.isPublished).length +
            state.content.exercises.filter((row) => !row.isPublished).length +
            state.content.badges.filter((row) => !row.isPublished).length;
          const pendingDeletions = Object.values(state.users).filter(
            (user) => user.profile.deletionRequestedAt,
          ).length;
          return {
            totalUsers,
            totalLessons: state.content.lessons.filter((row) => row.isPublished).length,
            totalQuizzes: state.content.quizzes.filter((row) => row.isPublished).length,
            totalChallenges: state.content.challenges.filter((row) => row.isPublished).length,
            activeLearners: learnerIds.size,
            completionRatePct:
              totalUsers > 0 ? Math.round((learnersWithProgress / totalUsers) * 100) : 0,
            pendingReviews: drafts + pendingDeletions,
          };
        },

        async getAuditLog(limit = 20): Promise<AdminAuditEntry[]> {
          const state = await loadState();
          await requireAdmin(state);
          return demoAdminAuditLog.slice(0, Math.max(1, limit)).map((entry) => ({ ...entry }));
        },

        async listContent(
          entity: string,
          status: 'all' | 'published' | 'draft' = 'all',
        ): Promise<AdminContentItem[]> {
          const state = await loadState();
          await requireAdmin(state);
          return adminRows(state, entity)
            .filter((row) =>
              status === 'all' ? true : status === 'published' ? row.published : !row.published,
            )
            .sort((a, b) => a.title.localeCompare(b.title))
            .map((row) => ({
              entity,
              contentId: row.id,
              title: row.title,
              status: row.published ? 'published' : 'draft',
              jsonbData: row.data,
            }));
        },

        async saveModule(input: AdminModuleInput): Promise<AdminContentItem> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          requireText(input.id, 'Module id is required.');
          requireText(input.slug, 'Slug is required.');
          requireText(input.title, 'Title is required.');
          if (!state.content.paths.some((path) => path.id === input.pathId)) {
            throw new Error('Module path not found.');
          }
          if (!Number.isInteger(input.orderIndex) || input.orderIndex < 1) {
            throw new Error('Module order must be a positive integer.');
          }
          if (input.xpReward < 0) throw new Error('XP reward cannot be negative.');
          if (
            state.content.modules.some(
              (row) =>
                row.pathId === input.pathId &&
                row.orderIndex === input.orderIndex &&
                row.id !== input.id,
            )
          ) {
            throw new Error(`Another module already uses order ${input.orderIndex} in this path.`);
          }

          const existing = state.content.modules.find((row) => row.id === input.id);
          const difficulty =
            state.content.paths.find((path) => path.id === input.pathId)?.difficulty ?? 'beginner';
          const row: DemoModule = {
            id: input.id,
            pathId: input.pathId,
            slug: input.slug.trim(),
            title: input.title.trim(),
            description: input.description,
            icon: input.icon || 'book-open',
            orderIndex: input.orderIndex,
            xpReward: input.xpReward,
            difficulty,
            isPublished: input.published,
          };
          if (existing) {
            Object.assign(existing, row);
          } else {
            state.content.modules.push(row);
          }
          pushAudit(
            user,
            existing ? 'content_updated' : 'content_created',
            'module',
            row.id,
            existing ? { ...existing } : null,
            row,
          );
          await persist(state);
          return adminItem('module', row.id, row.title, row.isPublished, { ...row });
        },

        async saveLesson(input: AdminContentInput): Promise<AdminContentResult> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          requireText(input.id, 'Lesson id is required.');
          requireText(input.slug, 'Slug is required.');
          requireText(input.title, 'Title is required.');
          if (!state.content.modules.some((module) => module.id === input.moduleId)) {
            throw new Error('Lesson module not found.');
          }
          if (!Number.isInteger(input.orderIndex) || input.orderIndex < 1) {
            throw new Error('Lesson order must be a positive integer.');
          }
          if (input.estimatedMinutes < 1) throw new Error('Estimated minutes must be at least 1.');
          if (input.xpReward < 0) throw new Error('XP reward cannot be negative.');
          if (
            state.content.lessons.some(
              (row) =>
                row.moduleId === input.moduleId &&
                row.orderIndex === input.orderIndex &&
                row.id !== input.id,
            )
          ) {
            throw new Error(`Another lesson already uses order ${input.orderIndex} in this module.`);
          }

          const existing = state.content.lessons.find((row) => row.id === input.id);
          const row: DemoLesson = {
            id: input.id,
            moduleId: input.moduleId,
            slug: input.slug.trim(),
            title: input.title.trim(),
            summary: input.summary,
            content: input.content,
            orderIndex: input.orderIndex,
            estimatedMinutes: input.estimatedMinutes,
            xpReward: input.xpReward,
            isPublished: input.published,
          };
          if (existing) {
            Object.assign(existing, row);
          } else {
            state.content.lessons.push(row);
          }
          pushAudit(
            user,
            existing ? 'content_updated' : 'content_created',
            'lesson',
            row.id,
            existing ? { ...existing } : null,
            row,
          );
          await persist(state);
          return {
            id: row.id,
            moduleId: row.moduleId,
            slug: row.slug,
            title: row.title,
            summary: row.summary,
            content: row.content,
            orderIndex: row.orderIndex,
            estimatedMinutes: row.estimatedMinutes,
            xpReward: row.xpReward,
            published: row.isPublished,
          };
        },

        async saveQuiz(input: AdminQuizInput): Promise<AdminContentItem> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          requireText(input.id, 'Quiz id is required.');
          requireText(input.slug, 'Slug is required.');
          requireText(input.title, 'Title is required.');
          if (input.kind !== 'module' && input.kind !== 'path') {
            throw new Error('Quiz kind must be module or path.');
          }
          let moduleId: string | null = input.moduleId;
          let pathId: string | null = input.pathId;
          if (input.kind === 'module') {
            if (!moduleId || !state.content.modules.some((row) => row.id === moduleId)) {
              throw new Error('Quiz module not found.');
            }
            pathId = null;
          } else {
            if (!pathId || !state.content.paths.some((row) => row.id === pathId)) {
              throw new Error('Quiz path not found.');
            }
            moduleId = null;
          }
          if (input.timeLimitSeconds !== null && input.timeLimitSeconds < 1) {
            throw new Error('Time limit must be a positive number of seconds.');
          }
          if (input.passScore < 0 || input.passScore > 100) {
            throw new Error('Pass score must be between 0 and 100.');
          }
          if (input.xpReward < 0) throw new Error('XP reward cannot be negative.');
          if (
            input.published &&
            !state.content.questions.some((question) => question.quizId === input.id)
          ) {
            throw new Error('A quiz needs at least one question before publishing.');
          }

          const existing = state.content.quizzes.find((row) => row.id === input.id);
          const row: DemoQuiz = {
            id: input.id,
            moduleId,
            pathId,
            slug: input.slug.trim(),
            title: input.title.trim(),
            description: input.description,
            kind: input.kind,
            timeLimitSeconds: input.timeLimitSeconds,
            passScore: input.passScore,
            xpReward: input.xpReward,
            isPublished: input.published,
          };
          if (existing) {
            Object.assign(existing, row);
          } else {
            state.content.quizzes.push(row);
          }
          pushAudit(
            user,
            existing ? 'content_updated' : 'content_created',
            'quiz',
            row.id,
            existing ? { ...existing } : null,
            row,
          );
          await persist(state);
          return adminItem('quiz', row.id, row.title, row.isPublished, { ...row });
        },

        async getQuizQuestions(quizId: string): Promise<AdminQuestion[]> {
          const state = await loadState();
          await requireAdmin(state);
          return state.content.questions
            .filter((question) => question.quizId === quizId)
            .map((question) => ({
              id: question.id,
              quizId: question.quizId,
              type: question.type,
              prompt: question.prompt,
              codeSnippet: question.codeSnippet ?? null,
              options: question.options ?? null,
              points: question.points,
              correctAnswer: question.correctAnswer,
              acceptedAnswers: question.acceptedAnswers ?? null,
              explanation: question.explanation,
            }));
        },

        async saveQuizQuestion(input: AdminQuestionInput): Promise<AdminQuestion> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          requireText(input.id, 'Question id is required.');
          if (!state.content.quizzes.some((quiz) => quiz.id === input.quizId)) {
            throw new Error('Question quiz not found.');
          }
          if (
            input.type !== 'multiple_choice' &&
            input.type !== 'true_false' &&
            input.type !== 'fill_blank' &&
            input.type !== 'code_output'
          ) {
            throw new Error(`Unknown question type: ${input.type}`);
          }
          requireText(input.prompt, 'Question prompt is required.');
          if (!Number.isInteger(input.points) || input.points < 1) {
            throw new Error('Question points must be at least 1.');
          }
          if (input.type === 'multiple_choice') {
            if (!input.options || input.options.length < 2) {
              throw new Error('Multiple choice questions need at least two options.');
            }
            if (typeof input.correctAnswer !== 'string' || !input.correctAnswer) {
              throw new Error('Choose one of the options as the correct answer.');
            }
            if (!input.options.includes(input.correctAnswer)) {
              throw new Error('The correct answer must match one of the options.');
            }
          } else if (input.type === 'true_false') {
            if (typeof input.correctAnswer !== 'boolean') {
              throw new Error('True/false questions need a boolean correct answer.');
            }
          } else if (
            !String(input.correctAnswer ?? '').trim() &&
            (!input.acceptedAnswers || input.acceptedAnswers.length === 0)
          ) {
            throw new Error('Add a correct answer or at least one accepted answer.');
          }

          const existing = state.content.questions.find((row) => row.id === input.id);
          const row: SeedQuizQuestion = {
            id: input.id,
            quizId: input.quizId,
            type: input.type,
            prompt: input.prompt.trim(),
            codeSnippet: input.codeSnippet ?? undefined,
            options: input.options ?? undefined,
            points: input.points,
            correctAnswer: input.correctAnswer ?? '',
            acceptedAnswers: input.acceptedAnswers ?? undefined,
            explanation: input.explanation,
          };
          if (existing) {
            Object.assign(existing, row);
          } else {
            state.content.questions.push(row);
          }
          const safe = {
            id: row.id,
            quizId: row.quizId,
            type: row.type,
            prompt: row.prompt,
            codeSnippet: row.codeSnippet ?? null,
            options: row.options ?? null,
            points: row.points,
            explanation: row.explanation,
          };
          pushAudit(
            user,
            existing ? 'content_updated' : 'content_created',
            'question',
            row.id,
            existing ? safe : null,
            safe,
          );
          await persist(state);
          return {
            id: row.id,
            quizId: row.quizId,
            type: row.type,
            prompt: row.prompt,
            codeSnippet: row.codeSnippet ?? null,
            options: row.options ?? null,
            points: row.points,
            correctAnswer: row.correctAnswer,
            acceptedAnswers: row.acceptedAnswers ?? null,
            explanation: row.explanation,
          };
        },

        async saveExercise(input: AdminExerciseInput): Promise<AdminContentItem> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          requireText(input.id, 'Exercise id is required.');
          requireText(input.slug, 'Slug is required.');
          requireText(input.title, 'Title is required.');
          requireText(input.prompt, 'Exercise prompt is required.');
          if (!state.content.modules.some((module) => module.id === input.moduleId)) {
            throw new Error('Exercise module not found.');
          }
          if (input.xpReward < 0) throw new Error('XP reward cannot be negative.');

          const existing = state.content.exercises.find((row) => row.id === input.id);
          const row: DemoExercise = {
            id: input.id,
            moduleId: input.moduleId,
            slug: input.slug.trim(),
            title: input.title.trim(),
            language: input.language,
            kind: input.kind ?? existing?.kind ?? 'code',
            prompt: input.prompt,
            starterCode: input.starterCode,
            solution: input.solution ?? existing?.solution ?? '',
            hints: [...input.hints],
            xpReward: input.xpReward,
            // The admin form does not edit validators in M9; keep the existing
            // one, or accept any non-empty solution for new exercises.
            validator: existing?.validator ?? { successMessage: 'Checks passed.' },
            isPublished: input.published,
          };
          if (existing) {
            Object.assign(existing, row);
          } else {
            state.content.exercises.push(row);
          }
          pushAudit(
            user,
            existing ? 'content_updated' : 'content_created',
            'exercise',
            row.id,
            existing ? { ...existing } : null,
            row,
          );
          await persist(state);
          return adminItem('exercise', row.id, row.title, row.isPublished, { ...row });
        },

        async saveChallenge(input: AdminChallengeInput): Promise<AdminContentItem> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          requireText(input.id, 'Challenge id is required.');
          requireText(input.slug, 'Slug is required.');
          requireText(input.title, 'Title is required.');
          requireText(input.prompt, 'Challenge prompt is required.');
          if (input.estimatedMinutes < 1) {
            throw new Error('Estimated minutes must be at least 1.');
          }
          if (input.points < 0) throw new Error('Challenge points cannot be negative.');

          const answerType = input.answerType ?? 'identification';
          const options = (input.options ?? []).map((option) => ({
            id: option.id.trim(),
            label: option.label.trim(),
          }));
          const correctOptionId = (input.correctOptionId ?? '').trim();
          const ids = options.map((option) => option.id);
          if (new Set(ids).size !== ids.length) {
            throw new Error('Option ids must be unique.');
          }
          if (answerType === 'true_false') {
            if (
              options.length !== 2 ||
              !ids.includes('tf-true') ||
              !ids.includes('tf-false')
            ) {
              throw new Error('True/false challenges need True and False options.');
            }
          }
          if (answerType !== 'identification' && !ids.includes(correctOptionId)) {
            throw new Error('Choose a valid correct option.');
          }

          const existing = state.content.challenges.find((row) => row.id === input.id);
          const identification = answerType === 'identification';
          const trimmedFlag = input.flag.trim();
          if (identification && !trimmedFlag && !existing) {
            throw new Error('A challenge needs at least one accepted flag.');
          }
          const hashes = input.acceptedFlags
            .map((flag) => flag.trim())
            .filter(Boolean)
            .map(flagHash);
          const flagHashValue = identification
            ? trimmedFlag
              ? flagHash(trimmedFlag)
              : existing!.flagHash
            : '';

          const row: DemoChallenge = {
            id: input.id,
            slug: input.slug.trim(),
            title: input.title.trim(),
            category: input.category,
            difficulty: input.difficulty,
            answerType,
            options: identification ? [] : options,
            points: input.points,
            prompt: input.prompt,
            payload: input.payload,
            flagHash: flagHashValue,
            acceptedFlagHashes: identification ? Array.from(new Set(hashes)) : [],
            correctOptionId: identification ? '' : correctOptionId,
            explanation: input.explanation,
            estimatedMinutes: input.estimatedMinutes,
            hints: existing?.hints ?? [],
            isPublished: input.published,
          };
          if (identification && !row.flagHash) {
            throw new Error('A challenge needs at least one accepted flag.');
          }
          if (existing) {
            Object.assign(existing, row);
          } else {
            state.content.challenges.push(row);
          }
          pushAudit(
            user,
            existing ? 'content_updated' : 'content_created',
            'challenge',
            row.id,
            existing ? sanitizeChallenge(existing) : null,
            sanitizeChallenge(row),
          );
          await persist(state);
          return adminItem('challenge', row.id, row.title, row.isPublished, adminChallengeData(row));
        },

        async saveBadge(input: AdminBadgeInput): Promise<AdminContentItem> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          requireText(input.id, 'Badge id is required.');
          requireText(input.slug, 'Slug is required.');
          requireText(input.title, 'Title is required.');

          const existing = state.content.badges.find((row) => row.id === input.id);
          const row: DemoBadge = {
            id: input.id,
            slug: input.slug.trim(),
            title: input.title.trim(),
            description: input.description,
            icon: input.icon || 'award',
            isPublished: input.published,
          };
          if (existing) {
            Object.assign(existing, row);
          } else {
            state.content.badges.push(row);
          }
          pushAudit(
            user,
            existing ? 'content_updated' : 'content_created',
            'badge',
            row.id,
            existing ? { ...existing } : null,
            row,
          );
          await persist(state);
          return adminItem('badge', row.id, row.title, row.isPublished, { ...row });
        },

        async setPublished(
          entity: AdminPublishEntity,
          id: string,
          published: boolean,
        ): Promise<AdminContentItem> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          const rows = adminRows(state, entity);
          const match = rows.find((row) => row.id === id);
          if (!match) throw new Error('Content not found.');
          const before = { ...match.data };
          setPublishedFlag(state, entity, id, published);
          const after = adminRows(state, entity).find((row) => row.id === id);
          pushAudit(
            user,
            published ? 'content_published' : 'content_unpublished',
            entity,
            id,
            before,
            after?.data ?? null,
          );
          await persist(state);
          return adminItem(entity, id, match.title, published, after?.data ?? {});
        },

        async listUsers(search = ''): Promise<AdminUserRow[]> {
          const state = await loadState();
          await requireAdmin(state);
          const query = search.trim().toLowerCase();
          const lessonsTotal = state.content.lessons.filter(
            (lesson) => lesson.isPublished,
          ).length;
          return Object.values(state.users)
            .map((user) => {
              const progress = state.progress[user.profile.email] ?? emptyProgress();
              return {
                id: user.profile.id,
                displayName: user.profile.displayName,
                level: user.profile.level,
                xp: user.profile.xp,
                streakCurrent: user.profile.streakCurrent,
                lessonsCompleted: progress.completedLessons.length,
                lessonsTotal,
                joinedAt: user.profile.createdAt,
                deletionRequestedAt: user.profile.deletionRequestedAt,
                deletionRequestHandledAt: null,
                isAdmin: Boolean(user.profile.isAdmin),
              };
            })
            .filter(
              (row) => query === '' || row.displayName.toLowerCase().includes(query),
            )
            .sort((a, b) => {
              const aPending = a.deletionRequestedAt ? 1 : 0;
              const bPending = b.deletionRequestedAt ? 1 : 0;
              if (aPending !== bPending) return bPending - aPending;
              return a.displayName.localeCompare(b.displayName);
            });
        },

        async handleDeletionRequest(userId: string): Promise<void> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          const target = Object.values(state.users).find((entry) => entry.profile.id === userId);
          if (!target || !target.profile.deletionRequestedAt) {
            throw new Error('No open deletion request for that learner.');
          }
          target.profile.deletionRequestedAt = null;
          pushAudit(user, 'deletion_request_handled', 'profile', userId, null, {
            userId,
            handledAt: new Date().toISOString(),
          });
          await persist(state);
        },

        async deleteUser(userId: string): Promise<void> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          const match = Object.entries(state.users).find(
            ([, entry]) => entry.profile.id === userId,
          );
          if (!match) {
            throw new Error('User not found.');
          }
          const [email, target] = match;
          if (target.profile.id === user.profile.id) {
            throw new Error('You cannot delete your own account.');
          }
          if (target.profile.isAdmin) {
            throw new Error('Admin accounts cannot be deleted here.');
          }

          pushAudit(user, 'user_deleted', 'profile', userId, copyProfile(target.profile), null);
          delete state.users[email];
          delete state.progress[email];
          await persist(state);
        },
      },
  };

  return backend;
}

/** Test/settings helper: clears persisted demo data and re-seeds on next read. */
export async function resetDemoBackend(): Promise<void> {
  cache = null;
  loading = null;
  demoAdminAuditLog.length = 0;
  await AsyncStorage.removeItem(STORAGE_KEY);
}
