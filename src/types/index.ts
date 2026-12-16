export type ThemePreference = 'system' | 'light' | 'dark';
export type BackendMode = 'demo' | 'supabase' | 'error';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type CodeLanguage =
  | 'javascript'
  | 'typescript'
  | 'tsx'
  | 'json'
  | 'sql'
  | 'bash'
  | 'python'
  | 'java'
  | 'css'
  | 'html'
  | 'text';

/** How an exercise answer is entered and checked. Never executes learner code. */
export type ExerciseKind = 'code' | 'fill-in-the-blank' | 'fix-the-bug' | 'arrange-code';

export type ChallengeCategory =
  | 'phishing'
  | 'passwords'
  | 'web'
  | 'network'
  | 'forensics'
  | 'social';

export type QuestionType = 'multiple_choice' | 'true_false' | 'fill_blank' | 'code_output';
export type ChallengeAnswerType = 'multiple_choice' | 'true_false' | 'identification';
export type XpSource = 'lesson' | 'quiz' | 'exercise' | 'challenge' | 'streak' | 'badge';

/** Shared level math result. `previousLevel` is captured before XP was applied. */
export interface LevelProgress {
  previousLevel: number;
  level: number;
  xp: number;
  leveledUp: boolean;
}

/**
 * Every XP-earning action returns this shape so the UI can show a level-up
 * banner without guessing. `xpAwarded` is the amount actually applied after
 * the zero floor (hint costs can be clamped).
 */
export interface XpAward {
  xpAwarded: number;
  xp: number;
  level: number;
  previousLevel: number;
  leveledUp: boolean;
}

export type LessonCompletionResult = XpAward;

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  initials: string;
  skillLevel: SkillLevel;
  interests: string[];
  xp: number;
  level: number;
  streakCurrent: number;
  streakLongest: number;
  lastActiveOn: string | null;
  themePreference: ThemePreference;
  notificationsEnabled: boolean;
  isAdmin: boolean;
  /** Optional leaderboard profile fields introduced by M15. */
  nickname?: string | null;
  leaderboardVisible?: boolean;
  /** Set when the learner asks for account deletion from Settings. */
  deletionRequestedAt: string | null;
  createdAt: string;
}

export interface LessonBlockHeading {
  type: 'heading';
  text: string;
}

export interface LessonBlockParagraph {
  type: 'paragraph';
  text: string;
}

export interface LessonBlockCode {
  type: 'code';
  language: CodeLanguage;
  code: string;
  caption?: string;
}

export interface LessonBlockCallout {
  type: 'callout';
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  text: string;
}

export interface LessonBlockList {
  type: 'list';
  ordered?: boolean;
  items: string[];
}

export type LessonBlock =
  | LessonBlockHeading
  | LessonBlockParagraph
  | LessonBlockCode
  | LessonBlockCallout
  | LessonBlockList;

export interface LearningPath {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  icon: string;
  orderIndex: number;
  moduleCount: number;
  completedModules: number;
}

export interface LearningModule {
  id: string;
  pathId: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  orderIndex: number;
  xpReward: number;
  difficulty: Difficulty;
  lessonCount: number;
  completedLessons: number;
  isLocked: boolean;
  isCompleted: boolean;
}

export interface Lesson {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  summary: string;
  content: LessonBlock[];
  orderIndex: number;
  estimatedMinutes: number;
  xpReward: number;
  isLocked: boolean;
  isCompleted: boolean;
}

export interface Exercise {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  language: CodeLanguage;
  kind: ExerciseKind;
  prompt: string;
  starterCode: string;
  /** Canonical answer used by static checks and the delayed solution reveal. */
  solution: string;
  hints: string[];
  /** Programming answers/hints arrive only through guarded reveal RPCs. */
  hintCount?: number;
  revealedHintCount?: number;
  solutionRevealed?: boolean;
  failedAttempts?: number;
  xpReward: number;
  isCompleted: boolean;
}

export interface ExerciseResult extends XpAward {
  passed: boolean;
  message: string;
  output?: string;
}

export interface QuizQuestion {
  id: string;
  quizId: string;
  type: QuestionType;
  prompt: string;
  codeSnippet?: string;
  options?: string[];
  points: number;
}

export interface Quiz {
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
  questionCount: number;
}

export interface QuizAnswer {
  questionId: string;
  answer: string | boolean | string[];
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  userId: string;
  startedAt: string;
  completedAt: string | null;
  score: number;
  maxScore: number;
  passed: boolean;
  answers: QuizAnswer[];
}

export interface QuizAnswerCheck {
  correct: boolean;
  explanation: string;
}

export interface QuizResult extends XpAward {
  attempt: QuizAttempt;
  questions: QuizQuestion[];
  explanations: Record<string, string>;
  correctCount: number;
  correctByQuestion: Record<string, boolean>;
}

export type ChallengePayload =
  | { type: 'text'; content: string }
  | { type: 'email'; from: string; subject: string; body: string }
  | { type: 'code'; language: CodeLanguage; code: string }
  | { type: 'logs'; lines: string[] };

export interface ChallengeHint {
  id: string;
  text: string;
  pointCost: number;
  isRevealed: boolean;
}

/** Presentation-only option data. The correct id stays server-side. */
export interface ChallengeOption {
  id: string;
  label: string;
}

export interface Challenge {
  id: string;
  slug: string;
  title: string;
  category: ChallengeCategory;
  difficulty: Difficulty;
  answerType: ChallengeAnswerType;
  points: number;
  prompt: string;
  estimatedMinutes: number;
  isSolved: boolean;
  /** Empty for identification challenges; never contains a correctness marker. */
  options: ChallengeOption[];
  hints: ChallengeHint[];
}

export interface ChallengeDetail extends Challenge {
  payload: ChallengePayload;
  /** Only present once the learner has solved this challenge. */
  explanation: string | null;
}

export interface ChallengeResult extends XpAward {
  correct: boolean;
  message: string;
  explanation?: string;
  /** True when the 30-second wrong-guess cooldown is active. */
  throttled?: boolean;
  retryAfterSeconds?: number;
}

/**
 * The one progress/profile payload every screen reads. Backends return the raw
 * records; `deriveProgress` adds the derived numbers using shared formulas.
 */
export interface ProgressData {
  profile: Profile;
  paths: LearningPath[];
  modules: LearningModule[];
  lessons: Lesson[];
  challenges: Challenge[];
  badges: Badge[];
  /** Local calendar dates (YYYY-MM-DD) with at least one recorded activity. */
  activityDays: string[];
}

export interface ProgressSnapshot extends ProgressData {
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  xpPerLevel: number;
  modulesDone: number;
  modulesTotal: number;
  pathProgress: number;
  lessonsDone: number;
  lessonsTotal: number;
  challengesSolved: number;
  challengesTotal: number;
  badgesEarned: number;
  badgesTotal: number;
  streakCurrent: number;
  streakLongest: number;
  today: string;
  weekDays: StreakDay[];
  weekCompleted: number;
  /** First incomplete, unlocked lesson in path/module/lesson order. */
  continueLesson: Lesson | null;
  continueModule: LearningModule | null;
}

export interface Badge {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  earnedAt: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  initials: string;
  xp: number;
  isCurrentUser: boolean;
}

export interface Leaderboard {
  scope: 'weekly' | 'all_time';
  entries: LeaderboardEntry[];
  currentUserRank: number | null;
  /** Present when the M15 overview RPC (or the demo fixture) answered. */
  overview?: LeaderboardOverview;
}

export type LeaderboardOverviewMe = {
  rank: number | null;
  xp: number;
  level: number;
  /** XP still needed to reach the next visible rank; null when unranked. */
  xp_to_next: number | null;
  /** Positive means the learner climbed since the previous week. */
  rank_change: number | null;
  visible: boolean;
};

export type LeaderboardOverviewEntry = {
  rank: number;
  display_name: string;
  initials: string;
  xp: number;
  level: number;
  rank_change: number | null;
  is_current_user: boolean;
};

/** The server-owned, privacy-safe leaderboard snapshot. */
export interface LeaderboardOverview {
  period_start: string | null;
  period_end: string | null;
  participants: number;
  me: LeaderboardOverviewMe;
  entries: LeaderboardOverviewEntry[];
}

export interface StreakDay {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  label: string;
  completed: boolean;
  isToday: boolean;
}

export interface StreakMilestone {
  days: number;
  earned: boolean;
}

export interface StreakSummary {
  streakCurrent: number;
  streakLongest: number;
  lastActiveOn: string | null;
  today: string;
  weekStart: string;
  weekEnd: string;
  weekCompleted: number;
  weekDays: StreakDay[];
  milestones: StreakMilestone[];
  nextMilestone: number;
}

export interface XpEvent {
  id: string;
  userId: string;
  source: XpSource;
  sourceId: string | null;
  amount: number;
  createdAt: string;
}

export interface AuthSession {
  profile: Profile;
  accessToken?: string;
  expiresAt?: number;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface SignUpInput extends AuthCredentials {
  displayName: string;
  /** Collected during onboarding; defaults are applied if omitted. */
  skillLevel?: SkillLevel;
  interests?: string[];
}

export interface ProfileUpdate {
  displayName?: string;
  skillLevel?: SkillLevel;
  interests?: string[];
  themePreference?: ThemePreference;
  notificationsEnabled?: boolean;
}
