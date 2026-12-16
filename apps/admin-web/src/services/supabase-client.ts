import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

import { validateAdminEnv } from '../lib/adminEnv';

export function getSupabaseClient(): SupabaseClient | null {
  const env = process.env as {
    EXPO_PUBLIC_SUPABASE_URL?: string;
    EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
  };
  const validated = validateAdminEnv(env);
  if (!validated || 'message' in validated) return null;
  return createClient(validated.url, validated.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
}
