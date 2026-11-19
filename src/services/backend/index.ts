import { backendMode } from '@/services/env';

import { createDemoBackend } from './demo';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

export { BackendNotImplementedError } from './types';
export type {
  AdminService,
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
    if (backendMode === 'error') {
      throw new Error(
        'Supabase backend is not configured: EXPO_PUBLIC_BACKEND_MODE=supabase requires both ' +
          'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY. Set them, or switch ' +
          'EXPO_PUBLIC_BACKEND_MODE back to "demo".',
      );
    }
    activeBackend = backendMode === 'supabase' ? createSupabaseBackend() : createDemoBackend();
  }
  return activeBackend;
}

/** Test-only hook so unit tests can inject a fake backend. */
export function setBackendForTesting(backend: Backend | null): void {
  activeBackend = backend;
}

export { backendMode };
