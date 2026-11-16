import { create } from 'zustand';

import { getBackend } from '@/services/backend';
import { queryClient } from '@/services/query-client';
import type { AuthCredentials, AuthSession, Profile, ProfileUpdate, SignUpInput } from '@/types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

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

function applySession(set: (partial: Partial<AuthState>) => void, session: AuthSession) {
  set({ session, status: 'authenticated', error: null });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  session: null,
  error: null,

  async hydrate() {
    if (get().status !== 'loading') return;
    try {
      const session = await getBackend().auth.getSession();
      if (session) {
        applySession(set, session);
      } else {
        set({ status: 'unauthenticated', session: null });
      }
    } catch {
      set({ status: 'unauthenticated', session: null });
    }
  },

  async signIn(credentials) {
    set({ error: null });
    try {
      const session = await getBackend().auth.signIn(credentials);
      applySession(set, session);
    } catch (error) {
      set({ error: messageFor(error) });
      throw error;
    }
  },

  async signUp(input) {
    set({ error: null });
    try {
      const session = await getBackend().auth.signUp(input);
      applySession(set, session);
    } catch (error) {
      set({ error: messageFor(error) });
      throw error;
    }
  },

  async signOut() {
    try {
      await getBackend().auth.signOut();
    } finally {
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
  },

  async refreshProfile() {
    try {
      const profile = await getBackend().gamification.getProfile();
      const session = get().session;
      if (session) set({ session: { ...session, profile } });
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
