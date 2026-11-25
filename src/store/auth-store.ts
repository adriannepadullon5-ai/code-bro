import { create } from 'zustand';

import { clearLastSeenRank } from '@/lib/leaderboard-last-seen';
import { readOffline, removeOffline, writeOffline } from '@/lib/offline-cache';
import { logStartupStage } from '@/lib/startup-logger';
import { withTimeout } from '@/lib/with-timeout';
import { getBackend } from '@/services/backend';
import { queryClient } from '@/services/query-client';
import type { AuthCredentials, AuthSession, Profile, ProfileUpdate, SignUpInput } from '@/types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

/**
 * Hard outer bound for the entire hydrate path, including the offline cache
 * read that used to be able to block boot forever.
 */
export const HYDRATE_TIMEOUT_MS = 8000;

const PROFILE_CACHE_KEY = 'profile';

type AuthState = {
  status: AuthStatus;
  session: AuthSession | null;
  error: string | null;
  hydrate: () => Promise<void>;
  signIn: (credentials: AuthCredentials) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
};

function messageFor(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

async function applySession(set: (partial: Partial<AuthState>) => void, session: AuthSession) {
  set({ session, status: 'authenticated', error: null });
  try {
    await writeOffline(PROFILE_CACHE_KEY, session.profile);
  } catch {
    // A cache write failure must never block authentication.
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  session: null,
  error: null,

  async hydrate() {
    if (get().status !== 'loading') return;
    logStartupStage('session hydrate started');

    let cancelled = false;

    const runHydration = async () => {
      const cachedProfile = await withTimeout(
        readOffline<Profile>(PROFILE_CACHE_KEY).catch(() => null),
        HYDRATE_TIMEOUT_MS,
      );
      if (cancelled) return;

      if (cachedProfile) {
        logStartupStage('profile loaded');
        // Returning learners can open the app immediately. Resolve the live
        // session in the background so a slow profile request never blocks boot.
        await applySession(set, { profile: cachedProfile });
        void (async () => {
          try {
            const session = await withTimeout(getBackend().auth.getSession(), HYDRATE_TIMEOUT_MS);
            if (cancelled || get().status !== 'authenticated') return;
            if (session) {
              await applySession(set, session);
              logStartupStage('profile loaded');
            } else {
              set({ status: 'unauthenticated', session: null });
            }
          } catch {
            // Keep the cached profile when the refresh times out or fails.
          }
        })();
        return;
      }

      try {
        const session = await withTimeout(getBackend().auth.getSession(), HYDRATE_TIMEOUT_MS);
        if (cancelled) return;
        if (session) {
          await applySession(set, session);
          logStartupStage('profile loaded');
        } else {
          set({ status: 'unauthenticated', session: null });
        }
      } catch {
        if (!cancelled) set({ status: 'unauthenticated', session: null });
      }
    };

    try {
      await withTimeout(runHydration(), HYDRATE_TIMEOUT_MS);
    } catch {
      cancelled = true;
      set({ status: 'unauthenticated', session: null });
    } finally {
      logStartupStage('session hydrate finished');
    }
  },

  async signIn(credentials) {
    set({ error: null });
    try {
      const session = await getBackend().auth.signIn(credentials);
      await applySession(set, session);
    } catch (error) {
      set({ error: messageFor(error) });
      throw error;
    }
  },

  async signUp(input) {
    set({ error: null });
    try {
      const session = await getBackend().auth.signUp(input);
      await applySession(set, session);
    } catch (error) {
      set({ error: messageFor(error) });
      throw error;
    }
  },

  async signOut() {
    const userId = get().session?.profile.id;
    try {
      await getBackend().auth.signOut();
    } finally {
      // Celebration state must never survive into another account. Await it so
      // callers can safely refetch immediately after sign-out resolves.
      if (userId) await clearLastSeenRank(userId).catch(() => {});
      void removeOffline(PROFILE_CACHE_KEY).catch(() => {});
      queryClient.clear();
      set({ status: 'unauthenticated', session: null, error: null });
    }
  },

  async updateProfile(update) {
    const profile = await getBackend().auth.updateProfile(update);
    const session = get().session;
    if (session) {
      set({ session: { ...session, profile }, error: null });
    } else {
      set({ error: null });
    }
    void writeOffline(PROFILE_CACHE_KEY, profile).catch(() => {});
  },

  async refreshProfile() {
    try {
      const profile = await getBackend().gamification.getProfile();
      const session = get().session;
      if (session) {
        set({ session: { ...session, profile } });
        void writeOffline(PROFILE_CACHE_KEY, profile).catch(() => {});
      }
    } catch {
      // A failed refresh keeps the last known profile on screen.
    }
  },

  clearError() {
    set({ error: null });
  },
}));

export function useProfile(): Profile | null {
  return useAuthStore((state) => state.session?.profile ?? null);
}

/** Interests are collected during onboarding, so an empty list means it is pending. */
export function needsOnboarding(profile: Profile | null): boolean {
  return Boolean(profile && profile.interests.length === 0);
}
