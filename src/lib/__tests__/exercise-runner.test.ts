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
    const result = runExercise(
      validator,
      "function isSafeUrl(url) {\n  return url.startsWith('https://');\n}",
      60,
    );
    expect(result.passed).toBe(true);
    expect(result.xpAwarded).toBe(60);
    expect(result.output).toContain('no code was executed');
  });

  it('fails a solution that is too short', () => {
    const result = runExercise(validator, 'return', 60);
    expect(result.passed).toBe(false);
    expect(result.xpAwarded).toBe(0);
    expect(result.message).toMatch(/too short/i);
  });

  it('fails when a required pattern is missing', () => {
    const result = runExercise(
      validator,
      'function isSafeUrl(url) { return true; }',
      60,
    );
    expect(result.passed).toBe(false);
    expect(result.message).toMatch(/missing/i);
  });

  it('fails when a forbidden pattern is present', () => {
    const result = runExercise(
      validator,
      "function isSafeUrl(url) { eval(url); return url.startsWith('https://'); }",
      60,
    );
    expect(result.passed).toBe(false);
    expect(result.message).toMatch(/not allowed/i);
  });

  it('never executes submitted code', () => {
    const result = runExercise(
      {
        required: [],
        minLength: 1,
        successMessage: 'ok',
      },
      'throw new Error("this must not run")',
      10,
    );
    expect(result.passed).toBe(true);
  });
});
