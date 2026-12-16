export type AdminEnv = {
  url: string;
  anonKey: string;
};

export type AdminEnvError = { message: string } | null;

/** Admin website env validation: URL must be https and a Supabase host. */
export function validateAdminEnv(env: {
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
}): AdminEnv | AdminEnvError {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return { message: 'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY.' };
  }
  if (!/^https:\/\//.test(url)) {
    return { message: 'EXPO_PUBLIC_SUPABASE_URL must be an https URL.' };
  }
  let host = '';
  try {
    host = new URL(url).hostname;
  } catch {
    return { message: 'EXPO_PUBLIC_SUPABASE_URL must be a valid URL.' };
  }
  if (!host.endsWith('.supabase.co') && !host.startsWith('supabase.')) {
    return { message: 'EXPO_PUBLIC_SUPABASE_URL must be a Supabase host.' };
  }
  return { url, anonKey };
}
