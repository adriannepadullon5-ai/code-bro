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
  type SeedChallenge,
  type SeedQuiz,
  type SeedQuizQuestion,
} from '@/data/seed';
import { challengeBadges, exerciseBadges, lessonBadges, quizBadges } from '@/lib/badges';
import { runExercise, type ExerciseCheck } from '@/lib/exercise-runner';
import { sumWeeklyXp } from '@/lib/leaderboard';
import { createProgression } from '@/lib/progression';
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
  AdminContentInput,
  AdminContentItem,
  AdminContentResult,
  AdminStats,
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
  Lesson,
  Profile,
  ProfileUpdate,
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

import type { Backend } from './types';

const STORAGE_KEY = 'codebro.demo.state.v1';
const STATE_VERSION = 1;

/** In-memory admin audit trail for demo admin writes. */
const demoAdminAuditLog: AdminAuditEntry[] = [];

type DemoUser = {
  profile: Profile;
  password: string;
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
};

type DemoState = {
  version: number;
  users: Record<string, DemoUser>;
  sessionEmail: string | null;
  progress: Record<string, DemoProgress>;
};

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
  };
}

/** Existing persisted demo states predate M7, so fill new fields lazily. */
function normalizeProgress(progress: DemoProgress): DemoProgress {
  progress.activityDays ??= [];
  progress.challengeAttempts ??= {};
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
    users: { [email]: { profile, password: env.demoPassword } },
    sessionEmail: null,
    progress: { [email]: progress },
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

const progression = createProgression({
  paths: seedPaths,
  modules: seedModules,
  lessons: seedLessons,
});

function moduleCompleted(moduleId: string, progress: DemoProgress): boolean {
  return progression.moduleCompleted(moduleId, progress.completedLessons);
}

function moduleUnlocked(moduleId: string, progress: DemoProgress): boolean {
  return progression.moduleUnlocked(moduleId, progress.completedLessons);
}

function lessonUnlocked(lessonId: string, progress: DemoProgress): boolean {
  return progression.lessonUnlocked(lessonId, progress.completedLessons);
}

function toLearningPath(path: (typeof seedPaths)[number], progress: DemoProgress): LearningPath {
  const modules = seedModules.filter((module) => module.pathId === path.id);
  const completedModules = modules.filter((module) => moduleCompleted(module.id, progress)).length;
  return {
    ...path,
    moduleCount: modules.length,
    completedModules,
  };
}

function toLearningModule(
  module: (typeof seedModules)[number],
  progress: DemoProgress,
): LearningModule {
  const lessons = seedLessons.filter((lesson) => lesson.moduleId === module.id);
  const completedLessons = lessons.filter((lesson) =>
    progress.completedLessons.includes(lesson.id),
  ).length;
  const difficulty = seedPaths.find((entry) => entry.id === module.pathId)?.difficulty ?? 'beginner';
  return {
    ...module,
    lessonCount: lessons.length,
    completedLessons,
    difficulty,
    isLocked: !moduleUnlocked(module.id, progress),
    isCompleted: lessons.length > 0 && completedLessons === lessons.length,
  };
}

function toLesson(lesson: (typeof seedLessons)[number], progress: DemoProgress): Lesson {
  return {
    ...lesson,
    content: lesson.content,
    isLocked: !lessonUnlocked(lesson.id, progress),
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

function toQuiz(quiz: SeedQuiz): Quiz {
  return {
    ...quiz,
    questionCount: seedQuizQuestions.filter((question) => question.quizId === quiz.id).length,
  };
}

function toExercise(
  exercise: (typeof seedExercises)[number],
  progress: DemoProgress,
): Exercise {
  return {
    id: exercise.id,
    moduleId: exercise.moduleId,
    slug: exercise.slug,
    title: exercise.title,
    language: exercise.language,
    prompt: exercise.prompt,
    starterCode: exercise.starterCode,
    hints: [...exercise.hints],
    xpReward: exercise.xpReward,
    isCompleted: progress.passedExercises.includes(exercise.id),
  };
}

function toChallenge(challenge: SeedChallenge, progress: DemoProgress): Challenge {
  const revealed = progress.revealedHints[challenge.id] ?? [];
  return {
    id: challenge.id,
    slug: challenge.slug,
    title: challenge.title,
    category: challenge.category,
    difficulty: challenge.difficulty,
    points: challenge.points,
    prompt: challenge.prompt,
    estimatedMinutes: challenge.estimatedMinutes,
    isSolved: progress.solvedChallenges.includes(challenge.id),
    hints: challenge.hints.map((hint) => ({
      id: hint.id,
      // Unrevealed hint text never leaves the backend; only the price is public.
      text: revealed.includes(hint.id) ? hint.text : '',
      pointCost: hint.pointCost,
      isRevealed: revealed.includes(hint.id),
    })),
  };
}

function toChallengeDetail(challenge: SeedChallenge, progress: DemoProgress): ChallengeDetail {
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

function findQuiz(quizId: string): SeedQuiz {
  const quiz = seedQuizzes.find((entry) => entry.id === quizId);
  if (!quiz) throw new Error('That quiz does not exist.');
  return quiz;
}

function normalizeFlag(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function createDemoBackend(): Backend {
  return {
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
      async listPaths() {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return [...seedPaths]
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((path) => toLearningPath(path, progress));
      },

      async getPath(pathId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const path = seedPaths.find((entry) => entry.id === pathId);
        return path ? toLearningPath(path, progress) : null;
      },

      async listModules(pathId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return seedModules
          .filter((module) => module.pathId === pathId)
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((module) => toLearningModule(module, progress));
      },

      async getModule(moduleId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const module = seedModules.find((entry) => entry.id === moduleId);
        return module ? toLearningModule(module, progress) : null;
      },

      async listLessons(moduleId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return seedLessons
          .filter((lesson) => lesson.moduleId === moduleId)
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((lesson) => toLesson(lesson, progress));
      },

      async getLesson(lessonId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const lesson = seedLessons.find((entry) => entry.id === lessonId);
        return lesson ? toLesson(lesson, progress) : null;
      },

      async completeLesson(lessonId: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const lesson = seedLessons.find((entry) => entry.id === lessonId);
        if (!lesson) throw new Error('That lesson does not exist.');
        if (!lessonUnlocked(lessonId, progress)) {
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
            moduleCompleted: moduleCompleted(lesson.moduleId, progress),
            streakCurrent: user.profile.streakCurrent,
          }),
        );
        await persist(state);
        return award;
      },
    },

    quizzes: {
      async getQuiz(quizId: string) {
        const quiz = seedQuizzes.find((entry) => entry.id === quizId);
        return quiz ? toQuiz(quiz) : null;
      },

      async getQuizForModule(moduleId: string) {
        const quiz = seedQuizzes.find((entry) => entry.moduleId === moduleId);
        return quiz ? toQuiz(quiz) : null;
      },

      async getQuestions(quizId: string) {
        return seedQuizQuestions
          .filter((question) => question.quizId === quizId)
          .map(publicQuestion);
      },

      async startAttempt(quizId: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const quiz = findQuiz(quizId);

        if (quiz.moduleId && !moduleUnlocked(quiz.moduleId, progress)) {
          throw new Error('Finish the previous module to unlock this quiz.');
        }

        const questions = seedQuizQuestions.filter((question) => question.quizId === quizId);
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

        const question = seedQuizQuestions.find(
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

        const quiz = findQuiz(attempt.quizId);
        const questions = seedQuizQuestions.filter(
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
        return seedExercises
          .filter((exercise) => exercise.moduleId === moduleId)
          .map((exercise) => toExercise(exercise, progress));
      },

      async getExercise(exerciseId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const exercise = seedExercises.find((entry) => entry.id === exerciseId);
        return exercise ? toExercise(exercise, progress) : null;
      },

      async submitExercise(exerciseId: string, code: string, _hintsUsed: number) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const exercise = seedExercises.find((entry) => entry.id === exerciseId);
        if (!exercise) throw new Error('That exercise does not exist.');

        const result: ExerciseCheck = runExercise(exercise.validator, code, exercise.xpReward);
        if (!result.passed) {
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
        const award = awardXp(user.profile, progress, exercise.xpReward, 'exercise', exerciseId);
        grantBadges(progress, exerciseBadges(user.profile.streakCurrent));
        await persist(state);
        return { ...result, ...award };
      },
    },

    challenges: {
      async listChallenges() {
        const state = await loadState();
        const { progress } = await requireSession(state);
        return seedChallenges.map((challenge) => toChallenge(challenge, progress));
      },

      async getChallenge(challengeId: string) {
        const state = await loadState();
        const { progress } = await requireSession(state);
        const challenge = seedChallenges.find((entry) => entry.id === challengeId);
        return challenge ? toChallengeDetail(challenge, progress) : null;
      },

      async submitFlag(challengeId: string, flag: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const challenge = seedChallenges.find((entry) => entry.id === challengeId);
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

        const given = normalizeFlag(flag);
        const accepted = [challenge.flag, ...(challenge.acceptedFlags ?? [])].map(normalizeFlag);

        if (!given || !accepted.includes(given)) {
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
          message: `Flag accepted. +${award.xpAwarded} XP`,
          explanation: challenge.explanation,
        } satisfies ChallengeResult;
      },

      async revealHint(challengeId: string, hintId: string) {
        const state = await loadState();
        const { user, progress } = await requireSession(state);
        const challenge = seedChallenges.find((entry) => entry.id === challengeId);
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
      async getProfile() {
        const state = await loadState();
        const { user } = await requireSession(state);
        return copyProfile(user.profile);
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
            displayName: me.displayName,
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
          return {
            totalUsers,
            totalLessons: seedLessons.length,
            totalQuizzes: seedQuizzes.length,
            totalChallenges: seedChallenges.length,
            activeLearners: learnerIds.size,
            completionRatePct:
              totalUsers > 0
                ? Math.round((learnersWithProgress / totalUsers) * 100)
                : 0,
            pendingReviews: 0,
          };
        },

        async getAuditLog(limit = 20): Promise<AdminAuditEntry[]> {
          const state = await loadState();
          await requireAdmin(state);
          const rows = demoAdminAuditLog.slice(0, Math.max(1, limit));
          return rows.map((entry) => ({ ...entry }));
        },

        async listContent(
          entity: string,
          status: 'all' | 'published' | 'draft' = 'all',
        ): Promise<AdminContentItem[]> {
          const state = await loadState();
          await requireAdmin(state);

          const catalog: Record<string, readonly { id: string; title: string }[]> = {
            module: seedModules,
            lesson: seedLessons,
            quiz: seedQuizzes,
            exercise: seedExercises,
            challenge: seedChallenges,
            badge: seedBadges,
          };
          const rows = catalog[entity];
          if (!rows) {
            throw new Error(`Unknown content entity: ${entity}`);
          }
          if (status === 'draft') {
            // Every seeded demo item is published.
            return [];
          }
          return rows.map((row) => ({
            entity,
            contentId: row.id,
            title: row.title,
            status: 'published' as const,
            jsonbData: { ...row },
          }));
        },

        async saveLesson(input: AdminContentInput): Promise<AdminContentResult> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          demoAdminAuditLog.push({
            id: `audit-${demoAdminAuditLog.length + 1}`,
            adminId: user.profile.id,
            action: input.id ? 'content_updated' : 'content_created',
            entity: 'lesson',
            entityId: input.id,
            timestamp: new Date().toISOString(),
            before: null,
            after: {
              id: input.id,
              moduleId: input.moduleId,
              slug: input.slug,
              title: input.title,
              summary: input.summary,
              content: input.content,
              orderIndex: input.orderIndex,
              estimatedMinutes: input.estimatedMinutes,
              xpReward: input.xpReward,
              published: input.published,
            },
          });
          return {
            id: input.id,
            moduleId: input.moduleId,
            slug: input.slug,
            title: input.title,
            summary: input.summary,
            content: input.content,
            orderIndex: input.orderIndex,
            estimatedMinutes: input.estimatedMinutes,
            xpReward: input.xpReward,
            published: input.published,
          };
        },

        async handleDeletionRequest(userId: string): Promise<void> {
          const state = await loadState();
          const { user } = await requireAdmin(state);
          demoAdminAuditLog.push({
            id: `audit-${demoAdminAuditLog.length + 1}`,
            adminId: user.profile.id,
            action: 'deletion_request_handled',
            entity: 'profile',
            entityId: userId,
            timestamp: new Date().toISOString(),
            before: null,
            after: { userId, handledAt: new Date().toISOString() },
          });
        },
      },
  };
}

/** Test/settings helper: clears persisted demo data and re-seeds on next read. */
export async function resetDemoBackend(): Promise<void> {
  cache = null;
  loading = null;
  demoAdminAuditLog.length = 0;
  await AsyncStorage.removeItem(STORAGE_KEY);
}
