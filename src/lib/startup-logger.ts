/**
 * Stage-only startup logging. Messages never include env values, tokens, user
 * data, or error text — only fixed stage names that show where boot stalls in
 * `adb logcat`.
 */
export const STARTUP_STAGES = [
  'env checked',
  'session hydrate started',
  'session hydrate finished',
  'profile loaded',
  'boot gate timed out',
  'boot dismissed',
  'config error',
  'startup failed',
  'startup retry',
  'render error',
] as const;

export type StartupStage = (typeof STARTUP_STAGES)[number];

const suppressInTests = process.env.NODE_ENV === 'test';

export function logStartupStage(stage: StartupStage): void {
  if (suppressInTests) return;
  console.log(`[CodeBro startup] ${stage}`);
}
