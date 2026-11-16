import type { BackendMode } from '@/types';

const rawMode = process.env.EXPO_PUBLIC_BACKEND_MODE;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function clean(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

const requestedMode: BackendMode = clean(rawMode).toLowerCase() === 'supabase' ? 'supabase' : 'demo';

export const env = {
  requestedMode,
  supabaseUrl: clean(supabaseUrl),
  supabaseAnonKey: clean(supabaseAnonKey),
  demoEmail: clean(process.env.EXPO_PUBLIC_DEMO_EMAIL) || 'maya.chen@example.com',
  demoPassword: clean(process.env.EXPO_PUBLIC_DEMO_PASSWORD) || 'CodeBro!2026',
} as const;

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);

/**
 * Single switch for the whole app: set EXPO_PUBLIC_BACKEND_MODE to "supabase"
 * with valid keys and every service moves to Supabase. Anything else uses the
 * local demo backend.
 */
export const backendMode: BackendMode =
  env.requestedMode === 'supabase' && isSupabaseConfigured ? 'supabase' : 'demo';
