import type { BackendMode } from '@/types';

const rawMode = process.env.EXPO_PUBLIC_BACKEND_MODE;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function clean(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * isSupabaseConfigured checks if the two required Supabase env vars are both set.
 * Whitespace-only values count as missing.
 */
export const isSupabaseConfigured = Boolean(clean(supabaseUrl) && clean(supabaseAnonKey));

/**
 * Resolved mode from env.
 * - EXPO_PUBLIC_BACKEND_MODE=demo → demo (explicit opt-in only)
 * - EXPO_PUBLIC_BACKEND_MODE=supabase → supabase when both keys are set, otherwise error
 * - EXPO_PUBLIC_BACKEND_MODE unset → supabase when both keys are set, otherwise error
 * - Any other value → error
 *
 * A build with no Supabase variables never falls back to demo mode.
 */
export const requestedMode: BackendMode = (() => {
  const mode = clean(rawMode).toLowerCase();

  if (mode === 'demo') return 'demo';
  if (mode === 'supabase') return 'supabase';
  if (mode === '') return isSupabaseConfigured ? 'supabase' : 'error';
  return 'error';
})();

/**
 * backendMode determines which backend actually runs.
 * 'supabase' is only selected when both keys are present; otherwise the app
 * renders the configuration error screen.
 */
export const backendMode: BackendMode =
  requestedMode === 'supabase' && !isSupabaseConfigured ? 'error' : requestedMode;

/**
 * isDemoMode is true when running in demo mode (visible "Demo mode" label).
 */
export const isDemoMode = backendMode === 'demo';

/**
 * isErrorMode is true when the configuration is incomplete or invalid.
 * The app renders a visible error screen in this case.
 */
export const isErrorMode = backendMode === 'error';

/**
 * Names of the environment variables that are missing for Supabase mode.
 * Used by the configuration error screen.
 */
export const missingSupabaseKeys = [
  !clean(supabaseUrl) ? 'EXPO_PUBLIC_SUPABASE_URL' : null,
  !clean(supabaseAnonKey) ? 'EXPO_PUBLIC_SUPABASE_ANON_KEY' : null,
].filter((key): key is string => Boolean(key));

/**
 * Log a clear message when the app cannot pick a usable backend.
 * This runs at module load time so the developer sees it immediately.
 * The app also renders a visible error screen when isErrorMode is true.
 */
if (isErrorMode && process.env.NODE_ENV !== 'test') {
  console.error(
    '[CodeBro] Backend configuration is incomplete.\n' +
      '  Set both EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to use Supabase,\n' +
      '  or set EXPO_PUBLIC_BACKEND_MODE=demo to use the offline demo backend.\n' +
      '  A build without configuration does not fall back to demo mode.',
  );
}

/** Define env after the warning block so it's available for export. */
export const env = {
  requestedMode,
  supabaseUrl: clean(supabaseUrl),
  supabaseAnonKey: clean(supabaseAnonKey),
  demoEmail: clean(process.env.EXPO_PUBLIC_DEMO_EMAIL) || 'maya.chen@example.com',
  demoPassword: clean(process.env.EXPO_PUBLIC_DEMO_PASSWORD) || 'CodeBro!2026',
} as const;
