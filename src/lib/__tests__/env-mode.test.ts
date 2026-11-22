import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

type EnvModule = typeof import('@/services/env');

const VALID_URL = 'https://example.supabase.co';
const ANON_KEY = 'anon-key-test';
const DEMO_EMAIL = 'demo@example.test';
const DEMO_PASSWORD = 'demo-password-test';

const ENV_KEYS = [
  'EXPO_PUBLIC_BACKEND_MODE',
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_DEMO_EMAIL',
  'EXPO_PUBLIC_DEMO_PASSWORD',
] as const;

function loadEnv(): EnvModule {
  let envModule: EnvModule | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    envModule = require('@/services/env');
  });
  return envModule as EnvModule;
}

function setSupabase(url = VALID_URL, key = ANON_KEY): void {
  process.env.EXPO_PUBLIC_SUPABASE_URL = url;
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = key;
}

function setDemoCredentials(): void {
  process.env.EXPO_PUBLIC_DEMO_EMAIL = DEMO_EMAIL;
  process.env.EXPO_PUBLIC_DEMO_PASSWORD = DEMO_PASSWORD;
}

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
    expect(env.missingConfigKeys).toEqual(env.missingSupabaseKeys);
  });

  it('uses supabase mode when a valid URL and anon key are present', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'supabase';
    setSupabase();
    const env = loadEnv();
    expect(env.requestedMode).toBe('supabase');
    expect(env.backendMode).toBe('supabase');
    expect(env.isDemoMode).toBe(false);
    expect(env.isErrorMode).toBe(false);
    expect(env.missingSupabaseKeys).toEqual([]);
  });

  it('infers supabase mode when valid keys are present and mode is unset', () => {
    setSupabase();
    const env = loadEnv();
    expect(env.requestedMode).toBe('supabase');
    expect(env.backendMode).toBe('supabase');
    expect(env.isErrorMode).toBe(false);
  });

  it('uses error mode when supabase mode is requested but the key is missing', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'supabase';
    process.env.EXPO_PUBLIC_SUPABASE_URL = VALID_URL;
    const env = loadEnv();
    expect(env.requestedMode).toBe('supabase');
    expect(env.backendMode).toBe('error');
    expect(env.isErrorMode).toBe(true);
    expect(env.isDemoMode).toBe(false);
    expect(env.missingSupabaseKeys).toEqual(['EXPO_PUBLIC_SUPABASE_ANON_KEY']);
  });

  it('rejects a non-https Supabase URL', () => {
    setSupabase('http://example.supabase.co');
    const env = loadEnv();
    expect(env.backendMode).toBe('error');
    expect(env.missingSupabaseKeys).toEqual(['EXPO_PUBLIC_SUPABASE_URL']);
  });

  it('rejects a URL outside supabase.co', () => {
    setSupabase('https://example.com');
    const env = loadEnv();
    expect(env.backendMode).toBe('error');
    expect(env.missingSupabaseKeys).toEqual(['EXPO_PUBLIC_SUPABASE_URL']);
  });

  it('rejects a Supabase URL with an unexpected path', () => {
    setSupabase('https://example.supabase.co/project');
    const env = loadEnv();
    expect(env.backendMode).toBe('error');
    expect(env.missingSupabaseKeys).toEqual(['EXPO_PUBLIC_SUPABASE_URL']);
  });

  it('uses demo mode only with its explicit mode and credentials', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'demo';
    setDemoCredentials();
    const env = loadEnv();
    expect(env.requestedMode).toBe('demo');
    expect(env.backendMode).toBe('demo');
    expect(env.isDemoMode).toBe(true);
    expect(env.isErrorMode).toBe(false);
    expect(env.missingConfigKeys).toEqual([]);
  });

  it('fails closed when demo mode is requested without demo credentials', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'demo';
    const env = loadEnv();
    expect(env.requestedMode).toBe('demo');
    expect(env.backendMode).toBe('error');
    expect(env.isDemoMode).toBe(false);
    expect(env.isErrorMode).toBe(true);
    expect(env.missingConfigKeys).toEqual([
      'EXPO_PUBLIC_DEMO_EMAIL',
      'EXPO_PUBLIC_DEMO_PASSWORD',
    ]);
  });

  it('keeps explicit demo mode even when Supabase keys are present', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'demo';
    setDemoCredentials();
    setSupabase();
    const env = loadEnv();
    expect(env.backendMode).toBe('demo');
    expect(env.isDemoMode).toBe(true);
  });

  it('does not expose demo credentials in supabase mode', () => {
    setSupabase();
    const { env } = loadEnv();
    expect(env.demoEmail).toBe('');
    expect(env.demoPassword).toBe('');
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

  it('fails closed for an unrecognized mode even with valid keys', () => {
    process.env.EXPO_PUBLIC_BACKEND_MODE = 'staging';
    setSupabase();
    const env = loadEnv();
    expect(env.requestedMode).toBe('error');
    expect(env.backendMode).toBe('error');
    expect(env.isErrorMode).toBe(true);
    expect(env.missingConfigKeys).toEqual([]);
  });

  it('isSupabaseConfigured requires a valid URL and anon key', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = VALID_URL;
    expect(loadEnv().isSupabaseConfigured).toBe(false);

    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
    expect(loadEnv().isSupabaseConfigured).toBe(false);

    process.env.EXPO_PUBLIC_SUPABASE_URL = '   ';
    expect(loadEnv().isSupabaseConfigured).toBe(false);

    process.env.EXPO_PUBLIC_SUPABASE_URL = VALID_URL;
    expect(loadEnv().isSupabaseConfigured).toBe(true);
  });

  it.each([
    ['https://example.supabase.co', true],
    ['https://example.supabase.co/', true],
    ['http://example.supabase.co', false],
    ['https://example.com', false],
    ['https://example.supabase.co.evil.test', false],
    ['https://example.supabase.co/path', false],
    ['https://example.supabase.co?x=1', false],
    ['   ', false],
  ])('isValidSupabaseUrl(%s) → %s', (value, expected) => {
    expect(loadEnv().isValidSupabaseUrl(value)).toBe(expected);
  });
});
