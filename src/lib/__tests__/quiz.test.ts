import {
  elapsedSeconds,
  isAnswerCorrect,
  isQuestionAnswered,
  isQuizExpired,
  normalizeAnswer,
  remainingSeconds,
  scorePercentage,
  scoreQuiz,
  unansweredQuestionIds,
  type ScoreableQuestion,
} from '@/lib/quiz';

const questions: ScoreableQuestion[] = [
  {
    id: 'q1',
    type: 'multiple_choice',
    points: 10,
    correctAnswer: 'An urgent deadline and a login link',
  },
  {
    id: 'q2',
    type: 'true_false',
    points: 10,
    correctAnswer: false,
  },
  {
    id: 'q3',
    type: 'fill_blank',
    points: 10,
    correctAnswer: 'url',
    acceptedAnswers: ['url', 'address', 'link address'],
  },
  {
    id: 'q4',
    type: 'code_output',
    points: 10,
    correctAnswer: 'login.paypa1.com',
  },
];

describe('quiz scoring', () => {
  it('normalizes casing and whitespace', () => {
    expect(normalizeAnswer('  Login.Paypa1.COM  ')).toBe('login.paypa1.com');
    expect(normalizeAnswer('correct   horse')).toBe('correct horse');
  });

  it('accepts any listed alternative answer', () => {
    expect(isAnswerCorrect(questions[2]!, 'Address')).toBe(true);
    expect(isAnswerCorrect(questions[2]!, 'link   address')).toBe(true);
    expect(isAnswerCorrect(questions[2]!, 'link')).toBe(false);
  });

  it('handles booleans and unanswered questions', () => {
    expect(isAnswerCorrect(questions[1]!, false)).toBe(true);
    expect(isAnswerCorrect(questions[1]!, true)).toBe(false);
    expect(isQuestionAnswered(questions[0]!, '')).toBe(false);
    expect(isQuestionAnswered(questions[1]!, false)).toBe(true);
  });

  it('scores a full attempt and applies the pass threshold', () => {
    const result = scoreQuiz(
      questions,
      {
        q1: 'an urgent deadline and a login link',
        q2: false,
        q3: 'URL',
        q4: 'login.paypa1.com',
      },
      70,
    );

    expect(result.score).toBe(40);
    expect(result.maxScore).toBe(40);
    expect(result.percentage).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.correctCount).toBe(4);
  });

  it('fails an attempt below the threshold and treats blanks as incorrect', () => {
    const result = scoreQuiz(questions, { q1: 'An urgent deadline and a login link' }, 70);

    expect(result.score).toBe(10);
    expect(result.percentage).toBe(25);
    expect(result.passed).toBe(false);
    expect(result.results.filter((entry) => !entry.correct)).toHaveLength(3);
  });

  it('never passes an empty quiz', () => {
    const result = scoreQuiz([], {}, 70);
    expect(result.maxScore).toBe(0);
    expect(result.percentage).toBe(0);
    expect(result.passed).toBe(false);
  });

  it('lists unanswered questions for the UI', () => {
    expect(unansweredQuestionIds(questions, { q1: 'x', q2: false })).toEqual(['q3', 'q4']);
  });

  it('computes percentages safely', () => {
    expect(scorePercentage(7, 10)).toBe(70);
    expect(scorePercentage(0, 0)).toBe(0);
    expect(scorePercentage(Number.NaN, 10)).toBe(0);
  });
});

describe('quiz timer', () => {
  it('computes elapsed seconds since the attempt started', () => {
    const startedAt = new Date(Date.now() - 90_000).toISOString();
    expect(elapsedSeconds(startedAt, new Date().toISOString())).toBeGreaterThanOrEqual(89);
    expect(elapsedSeconds(new Date().toISOString())).toBeLessThan(5);
  });

  it('computes remaining seconds and never expires untimed quizzes', () => {
    expect(remainingSeconds(null, new Date().toISOString())).toBe(Number.POSITIVE_INFINITY);
    expect(remainingSeconds(300, new Date(Date.now() - 60_000).toISOString())).toBeLessThanOrEqual(240);
    expect(remainingSeconds(300, new Date(Date.now() - 301_000).toISOString())).toBe(0);
  });

  it('flags timed attempts as expired once the limit passes', () => {
    expect(isQuizExpired(null, new Date().toISOString())).toBe(false);
    expect(isQuizExpired(300, new Date(Date.now() - 299_000).toISOString())).toBe(false);
    expect(isQuizExpired(300, new Date(Date.now() - 301_000).toISOString())).toBe(true);
  });
});
