import type { QuestionType, QuizAnswer, QuizQuestion } from '@/types';

export type ScoreableQuestion = {
  id: string;
  type: QuestionType;
  points: number;
  correctAnswer: string | boolean;
  acceptedAnswers?: string[];
};

export type AnswerValue = string | boolean | string[] | null | undefined;
export type AnswerMap = Record<string, AnswerValue>;

export type QuestionScore = {
  questionId: string;
  correct: boolean;
  points: number;
  awarded: number;
};

export type QuizScore = {
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  results: QuestionScore[];
  correctCount: number;
};

export function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizedList(values: string[]): string[] {
  return values.map(normalizeAnswer).filter(Boolean).sort();
}

export function isAnswerCorrect(
  question: ScoreableQuestion,
  answer: AnswerValue,
): boolean {
  if (answer === null || answer === undefined) return false;

  if (typeof question.correctAnswer === 'boolean') {
    return typeof answer === 'boolean' && answer === question.correctAnswer;
  }

  if (Array.isArray(answer)) {
    const expected = normalizedList(
      question.acceptedAnswers && question.acceptedAnswers.length > 0
        ? question.acceptedAnswers
        : [question.correctAnswer],
    );
    const given = normalizedList(answer);
    return expected.length === given.length && expected.every((value, index) => value === given[index]);
  }

  if (typeof answer !== 'string') return false;

  const normalized = normalizeAnswer(answer);
  if (!normalized) return false;

  const accepted = question.acceptedAnswers && question.acceptedAnswers.length > 0
    ? question.acceptedAnswers
    : [question.correctAnswer];

  return accepted.some((candidate) => normalizeAnswer(candidate) === normalized);
}

export function isQuestionAnswered(question: ScoreableQuestion, answer: AnswerValue): boolean {
  return hasAnswer(answer);
}

/** A question counts as answered when a concrete selection exists. */
export function hasAnswer(answer: AnswerValue): boolean {
  if (answer === null || answer === undefined) return false;
  if (typeof answer === 'boolean') return true;
  if (Array.isArray(answer)) return answer.some((value) => normalizeAnswer(value).length > 0);
  return normalizeAnswer(answer).length > 0;
}

export function unansweredQuestionIds(
  questions: ScoreableQuestion[],
  answers: AnswerMap,
): string[] {
  return questions
    .filter((question) => !isQuestionAnswered(question, answers[question.id]))
    .map((question) => question.id);
}

/**
 * Scores a quiz attempt. `passScore` is a percentage (0–100).
 * Unanswered questions are incorrect, never a crash.
 */
export function scoreQuiz(
  questions: ScoreableQuestion[],
  answers: AnswerMap,
  passScore: number,
): QuizScore {
  const results: QuestionScore[] = questions.map((question) => {
    const correct = isAnswerCorrect(question, answers[question.id]);
    return {
      questionId: question.id,
      correct,
      points: question.points,
      awarded: correct ? question.points : 0,
    };
  });

  const score = results.reduce((total, result) => total + result.awarded, 0);
  const maxScore = questions.reduce((total, question) => total + question.points, 0);
  const percentage = maxScore === 0 ? 0 : Math.round((score / maxScore) * 100);
  const threshold = Math.min(100, Math.max(0, passScore));

  return {
    score,
    maxScore,
    percentage,
    passed: maxScore > 0 && percentage >= threshold,
    results,
    correctCount: results.filter((result) => result.correct).length,
  };
}

/** Percentage score used for display and pass/fail checks. */
export function scorePercentage(score: number, maxScore: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0) return 0;
  return Math.round((score / maxScore) * 100);
}

/** Flattens an answer map into the backend's answer list shape. */
export function buildAnswerList(questions: QuizQuestion[], answers: AnswerMap): QuizAnswer[] {
  return questions.map((question) => ({
    questionId: question.id,
    answer: (answers[question.id] ?? null) as QuizAnswer['answer'],
  }));
}

/** Whole seconds elapsed between an attempt start and a reference time. */
export function elapsedSeconds(startedAt: string, nowIso: string = new Date().toISOString()): number {
  const start = Date.parse(startedAt);
  const now = Date.parse(nowIso);
  if (Number.isNaN(start) || Number.isNaN(now)) return 0;
  return Math.max(0, (now - start) / 1000);
}

/** Seconds left before a timed quiz auto-submits. Untimed quizzes never expire. */
export function remainingSeconds(timeLimitSeconds: number | null, startedAt: string, nowIso?: string): number {
  const limit = timeLimitSeconds ?? 0;
  if (!limit) return Number.POSITIVE_INFINITY;
  return Math.max(0, limit - elapsedSeconds(startedAt, nowIso));
}

/** Timed quizzes fail the attempt once the limit is reached; untimed quizzes never expire. */
export function isQuizExpired(timeLimitSeconds: number | null, startedAt: string, nowIso?: string): boolean {
  const limit = timeLimitSeconds ?? 0;
  if (!limit) return false;
  return elapsedSeconds(startedAt, nowIso) >= limit;
}
