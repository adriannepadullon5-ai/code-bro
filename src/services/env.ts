import type { BackendMode } from '@/types';

const rawMode = process.env.EXPO_PUBLIC_BACKEND_MODE;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function clean(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Requested mode from env.
 * - EXPO_PUBLIC_BACKEND_MODE=supabase requests Supabase mode
 * - EXPO_PUBLIC_BACKEND_MODE=demo forces demo mode
 * - If missing or unrecognized → defaults to 'demo'
 * 'supabase' is only selected when both URL AND anon key are present.
 */
export const requestedMode: BackendMode = (() => {
  const mode = clean(rawMode).toLowerCase();
  if (mode === 'supabase' || mode === 'demo') {
    return mode;
  }
  return 'demo'; // fallback for any other value
})();

/**
 * isSupabaseConfigured checks if the two required Supabase env vars are both set.
 * If only one is set, or neither, the app uses demo mode.
 * This prevents a silent fallback when the user intended Supabase mode but
 * forgot one of the two keys.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * backendMode determines which backend actually runs.
 * Priority:
 *   1. If requestedMode is 'supabase' AND both keys are present → 'supabase'
 *   2. If requestedMode is 'demo' → 'demo'
 *   3. If requestedMode is 'supabase' but keys are incomplete → 'error'
 *      (visible error screen in the app, not silent fallback)
 *   4. Otherwise → 'demo'
 */
export const backendMode: BackendMode =
  requestedMode === 'supabase' && isSupabaseConfigured
    ? 'supabase'
    : requestedMode === 'demo'
    ? 'demo'
    : 'error';

/**
 * isDemoMode is true when running in demo mode (visible "Demo mode" label).
 */
export const isDemoMode = backendMode === 'demo';

/**
 * isErrorMode is true when Supabase mode was requested but keys are incomplete.
 * The app should render a visible error screen in this case.
 */
export const isErrorMode = backendMode === 'error';

/**
 * Log a clear message when Supabase mode is requested but keys are incomplete.
 * This runs at module load time so the developer sees it immediately.
 * The app should also render a visible error screen when isErrorMode is true.
 */
if (requestedMode === 'supabase' && (!supabaseUrl || !supabaseAnonKey)) {
  console.error(
    '[CodeBro] EXPO_PUBLIC_BACKEND_MODE=supabase set, but Supabase keys are incomplete.\n' +
      '  Set both EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY,\n' +
      '  or change EXPO_PUBLIC_BACKEND_MODE=demo to use the local demo backend.\n' +
      '  Without valid keys the app will fall back to demo mode silently otherwise.'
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