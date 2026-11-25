import { backendMode, isDemoConfigured } from '@/services/env';

import { createDemoBackend } from './demo';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

export { BackendError, BackendNotImplementedError, hasBackendErrorCode } from './types';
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
        'Backend is not configured. Set EXPO_PUBLIC_SUPABASE_URL and ' +
          'EXPO_PUBLIC_SUPABASE_ANON_KEY to use Supabase, or set ' +
          'EXPO_PUBLIC_BACKEND_MODE=demo to use the offline demo backend.',
      );
    }
    if (backendMode === 'demo' && !isDemoConfigured) {
      throw new Error(
        'Demo mode requires EXPO_PUBLIC_DEMO_EMAIL and EXPO_PUBLIC_DEMO_PASSWORD.',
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
