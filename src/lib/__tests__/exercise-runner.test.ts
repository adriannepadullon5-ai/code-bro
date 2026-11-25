import { runExercise } from '@/lib/exercise-runner';
import type { SeedExerciseValidator } from '@/data/seed';

const validator: SeedExerciseValidator = {
  required: ['https://', 'return', 'function isSafeUrl'],
  forbidden: ['eval('],
  minLength: 40,
  successMessage: 'Looks good.',
};

describe('safe exercise runner', () => {
  it('passes a solution that contains every required pattern', () => {
    const result = runExercise({
      validator,
      code: "function isSafeUrl(url) {\n  return url.startsWith('https://');\n}",
      xpReward: 60,
    });
    expect(result.passed).toBe(true);
    expect(result.xpAwarded).toBe(60);
    expect(result.output).toContain('no code was executed');
  });

  it('fails a solution that is too short', () => {
    const result = runExercise({ validator, code: 'return', xpReward: 60 });
    expect(result.passed).toBe(false);
    expect(result.xpAwarded).toBe(0);
    expect(result.message).toMatch(/too short/i);
  });

  it('fails when a required pattern is missing', () => {
    const result = runExercise({
      validator,
      code: 'function isSafeUrl(url) { return true; }',
      xpReward: 60,
    });
    expect(result.passed).toBe(false);
    expect(result.message).toMatch(/missing/i);
  });

  it('fails when a forbidden pattern is present', () => {
    const result = runExercise({
      validator,
      code: "function isSafeUrl(url) { eval(url); return url.startsWith('https://'); }",
      xpReward: 60,
    });
    expect(result.passed).toBe(false);
    expect(result.message).toMatch(/not allowed/i);
  });

  it('never executes submitted code', () => {
    const result = runExercise({
      validator: { required: [], minLength: 1, successMessage: 'ok' },
      code: 'throw new Error("this must not run")',
      xpReward: 10,
    });
    expect(result.passed).toBe(true);
  });

  it('compares fill-in-the-blank answers as static text only', () => {
    const exact = {
      validator: { minLength: 1, successMessage: 'ok' },
      xpReward: 60,
      kind: 'fill-in-the-blank' as const,
      solution: 'int',
    };
    expect(runExercise({ ...exact, code: ' INT ' }).passed).toBe(true);
    expect(runExercise({ ...exact, code: 'long' }).passed).toBe(false);
  });

  it('compares arrange-code answers in order without interpreting them', () => {
    const exact = {
      validator: { minLength: 1, successMessage: 'ok' },
      xpReward: 60,
      kind: 'arrange-code' as const,
      solution: 'first\nsecond',
    };
    expect(runExercise({ ...exact, code: 'first  second' }).passed).toBe(true);
    expect(runExercise({ ...exact, code: 'second\nfirst' }).passed).toBe(false);
  });
});
