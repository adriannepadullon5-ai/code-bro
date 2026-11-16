import type { BackendMode } from '@/types';

const rawMode = process.env.EXPO_PUBLIC_BACKEND_MODE;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function clean(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Requested mode from env, defaults to 'demo' if missing or invalid.
 * 'supabase' is only selected when both URL AND anon key are present.
 */
const requestedMode: BackendMode = clean(rawMode).toLowerCase() === 'supabase' ? 'supabase' : 'demo';

/**
 * isSupabaseConfigured checks if the two required Supabase env vars are both set.
 * If only one is set, or neither, the app uses demo mode.
 * This prevents a silent fallback when the user intended Supabase mode but
 * forgot one of the two keys.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * backendMode determines which backend actually runs.
 * - If requestedMode is 'supabase' AND both keys are present → 'supabase'
 * - If requestedMode is 'supabase' but one or both keys are missing → 'demo'
 *   with a visible warning in the console
 * - Otherwise → 'demo'
 */
export const backendMode: BackendMode =
  requestedMode === 'supabase' && isSupabaseConfigured ? 'supabase' : 'demo';

/**
 * Log a clear warning when Supabase mode is requested but keys are incomplete.
 * This runs at module load time so the developer sees it immediately.
 */
if (requestedMode === 'supabase' && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn(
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