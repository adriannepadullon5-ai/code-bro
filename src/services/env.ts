import type { BackendMode } from '@/types';

const rawMode = process.env.EXPO_PUBLIC_BACKEND_MODE;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const demoEmail = process.env.EXPO_PUBLIC_DEMO_EMAIL;
const demoPassword = process.env.EXPO_PUBLIC_DEMO_PASSWORD;

const SUPABASE_URL_PATTERN =
  /^https:\/\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\.supabase\.co\/?$/i;

function clean(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** isValidSupabaseUrl accepts only an https URL on a *.supabase.co host. */
export function isValidSupabaseUrl(value: string): boolean {
  return SUPABASE_URL_PATTERN.test(clean(value));
}

const cleanedSupabaseUrl = clean(supabaseUrl);
const cleanedSupabaseAnonKey = clean(supabaseAnonKey);
const cleanedDemoEmail = clean(demoEmail);
const cleanedDemoPassword = clean(demoPassword);

/**
 * isSupabaseConfigured requires a syntactically valid Supabase URL and a
 * non-empty anon key. Whitespace-only values count as missing.
 */
export const isSupabaseConfigured =
  isValidSupabaseUrl(cleanedSupabaseUrl) && Boolean(cleanedSupabaseAnonKey);

/** isDemoConfigured requires both demo credentials; no defaults are shipped. */
export const isDemoConfigured = Boolean(cleanedDemoEmail && cleanedDemoPassword);

/**
 * Resolved mode from env.
 * - EXPO_PUBLIC_BACKEND_MODE=demo → demo only when both demo credentials are set
 * - EXPO_PUBLIC_BACKEND_MODE=supabase → supabase when the URL and key are valid, otherwise error
 * - EXPO_PUBLIC_BACKEND_MODE unset → supabase when the URL and key are valid, otherwise error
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
 * 'supabase' and 'demo' are only selected when their configuration is valid;
 * otherwise the app renders the configuration error screen.
 */
export const backendMode: BackendMode =
  requestedMode === 'supabase' && !isSupabaseConfigured
    ? 'error'
    : requestedMode === 'demo' && !isDemoConfigured
      ? 'error'
      : requestedMode;

/** isDemoMode is true when running in demo mode (visible "Demo mode" label). */
export const isDemoMode = backendMode === 'demo';

/** isErrorMode is true when the configuration is incomplete or invalid. */
export const isErrorMode = backendMode === 'error';

/** Names of missing/invalid Supabase variables, for the configuration screen. */
export const missingSupabaseKeys = [
  !isValidSupabaseUrl(cleanedSupabaseUrl) ? 'EXPO_PUBLIC_SUPABASE_URL' : null,
  !cleanedSupabaseAnonKey ? 'EXPO_PUBLIC_SUPABASE_ANON_KEY' : null,
].filter((key): key is string => Boolean(key));

/** Names of the variables that must be fixed for the resolved mode. */
export const missingConfigKeys =
  requestedMode === 'demo'
    ? [
        !cleanedDemoEmail ? 'EXPO_PUBLIC_DEMO_EMAIL' : null,
        !cleanedDemoPassword ? 'EXPO_PUBLIC_DEMO_PASSWORD' : null,
      ].filter((key): key is string => Boolean(key))
    : missingSupabaseKeys;

/**
 * Log a clear message when the app cannot pick a usable backend.
 * This runs at module load time so the developer sees it immediately.
 * Names only — no values are ever logged.
 */
if (isErrorMode && process.env.NODE_ENV !== 'test') {
  console.error(
    '[CodeBro] Backend configuration is incomplete.\n' +
      '  Set EXPO_PUBLIC_SUPABASE_URL to an https *.supabase.co URL and\n' +
      '  EXPO_PUBLIC_SUPABASE_ANON_KEY to use Supabase, or set\n' +
      '  EXPO_PUBLIC_BACKEND_MODE=demo with EXPO_PUBLIC_DEMO_EMAIL and\n' +
      '  EXPO_PUBLIC_DEMO_PASSWORD to use the offline demo backend.\n' +
      '  A build without configuration does not fall back to demo mode.',
  );
}

/** Define env after the warning block so it's available for export. */
export const env = {
  requestedMode,
  supabaseUrl: cleanedSupabaseUrl,
  supabaseAnonKey: cleanedSupabaseAnonKey,
  demoEmail: cleanedDemoEmail,
  demoPassword: cleanedDemoPassword,
} as const;
