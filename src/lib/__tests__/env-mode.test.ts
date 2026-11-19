import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

type EnvModule = typeof import('@/services/env');

function loadEnv(): EnvModule {
  let envModule: EnvModule | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    envModule = require('@/services/env');
  });
  return envModule as EnvModule;
}

const ENV_KEYS = [
  'EXPO_PUBLIC_BACKEND_MODE',
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_DEMO_EMAIL',
  'EXPO_PUBLIC_DEMO_PASSWORD',
] as const;

describe('env.ts mode table', () => {
  const savedEnv: Record<string, string | undefined> = {};
  let errorSpy: jest.SpiedFunction<typeof console.error>;

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
    for (const key of ENV_KEYS) {
      const value = savedEnv[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('fails closed when no env vars are set', () => {
    const env = loadEnv();
    expect(env.requestedMode).toBe('error');
    expect(env.backendMode).toBe('error');
    expect(env.isDemoMode).toBe(false);
    expect(env.isErrorMode).toBe(true);
    expect(env.missingSupabaseKeys).toEqual([
      'EXPO_PUBLIC_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY',
    ]);
  });

  it('uses supabase mode when both URL and anon key present', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'supabase';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-123';
    const env = loadEnv();
    expect(env.requestedMode).toBe('supabase');
    expect(env.backendMode).toBe('supabase');
    expect(env.isDemoMode).toBe(false);
    expect(env.isErrorMode).toBe(false);
    expect(env.missingSupabaseKeys).toEqual([]);
  });

  it('infers supabase mode when keys are present and mode is unset', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-123';
    const env = loadEnv();
    expect(env.requestedMode).toBe('supabase');
    expect(env.backendMode).toBe('supabase');
    expect(env.isErrorMode).toBe(false);
  });

  it('uses error mode when supabase mode requested but keys missing', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'supabase';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
    const env = loadEnv();
    expect(env.requestedMode).toBe('supabase');
    expect(env.backendMode).toBe('error');
    expect(env.isErrorMode).toBe(true);
    expect(env.isDemoMode).toBe(false);
    expect(env.missingSupabaseKeys).toEqual(['EXPO_PUBLIC_SUPABASE_ANON_KEY']);
  });

  it('uses demo mode only when EXPO_PUBLIC_BACKEND_MODE=demo', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'demo';
    const env = loadEnv();
    expect(env.requestedMode).toBe('demo');
    expect(env.backendMode).toBe('demo');
    expect(env.isDemoMode).toBe(true);
    expect(env.isErrorMode).toBe(false);
  });

  it('keeps explicit demo mode even when Supabase keys are present', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'demo';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-123';
    const env = loadEnv();
    expect(env.backendMode).toBe('demo');
    expect(env.isDemoMode).toBe(true);
  });

  it('fails closed when env vars are empty strings', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = '';
    process.env.EXPO_PUBLIC_SUPABASE_URL = '';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = '';
    const env = loadEnv();
    expect(env.requestedMode).toBe('error');
    expect(env.backendMode).toBe('error');
    expect(env.isDemoMode).toBe(false);
    expect(env.isErrorMode).toBe(true);
  });

  it('fails closed for an unrecognized mode even when keys are present', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'staging';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-123';
    const env = loadEnv();
    expect(env.requestedMode).toBe('error');
    expect(env.backendMode).toBe('error');
    expect(env.isErrorMode).toBe(true);
    expect(env.missingSupabaseKeys).toEqual([]);
  });

  it('isSupabaseConfigured requires both URL and anon key', () => {
    delete process.env.EXPO_PUBLIC_BACKEND_MODE;
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
    const envWithUrlOnly = loadEnv();
    expect(envWithUrlOnly.isSupabaseConfigured).toBe(false);

    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'key';
    const envWithKeyOnly = loadEnv();
    expect(envWithKeyOnly.isSupabaseConfigured).toBe(false);

    process.env.EXPO_PUBLIC_SUPABASE_URL = '   ';
    const envWithBlankUrl = loadEnv();
    expect(envWithBlankUrl.isSupabaseConfigured).toBe(false);

    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://supabase.example.com';
    const envFull = loadEnv();
    expect(envFull.isSupabaseConfigured).toBe(true);
  });
});
