import { backendMode } from '@/services/env';

import { createDemoBackend } from './demo';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

export { BackendNotImplementedError } from './types';
export type {
  AuthService,
  Backend,
  ChallengeService,
  ContentService,
  ExerciseService,
  GamificationService,
  QuizService,
} from './types';

let activeBackend: Backend | null = null;

export function getBackend(): Backend {
  if (!activeBackend) {
    activeBackend = backendMode === 'supabase' ? createSupabaseBackend() : createDemoBackend();
  }
  return activeBackend;
}

/** Test-only hook so unit tests can inject a fake backend. */
export function setBackendForTesting(backend: Backend | null): void {
  activeBackend = backend;
}

export { backendMode };
