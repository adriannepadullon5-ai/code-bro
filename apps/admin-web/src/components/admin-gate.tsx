import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Text, View } from 'react-native';

import { getBackend } from '@/services/backend';
import { useAuthStore } from '@/store/auth-store';

import { AdminSignIn } from './admin-sign-in';

type Check = 'idle' | 'checking' | 'admin' | 'rejected';

function clearBrowserStorage() {
  if (Platform.OS !== 'web') return;
  try {
    window.localStorage.clear();
  } catch {
    // Storage can be blocked; the session is already signed out.
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // Same as above.
  }
}

function Centered({ text }: { text: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#0B1220', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#94A3B8', fontSize: 15 }}>{text}</Text>
    </View>
  );
}

/**
 * Nothing under this gate mounts until the SERVER confirms the account is an
 * admin. The store may hold a cached profile, so it is never trusted here.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  const [check, setCheck] = useState<Check>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const run = useRef(0);

  useEffect(() => {
    if (status !== 'authenticated') {
      setCheck('idle');
      return;
    }
    const id = ++run.current;
    setCheck('checking');

    void (async () => {
      let isAdmin = false;
      let failed = false;
      try {
        const session = await getBackend().auth.getSession();
        isAdmin = Boolean(session?.profile.isAdmin);
      } catch {
        failed = true;
      }
      if (id !== run.current) return;

      if (isAdmin) {
        setCheck('admin');
        return;
      }

      setNotice(
        failed
          ? 'Could not verify your account. Please sign in again.'
          : 'This website is for administrators only.',
      );
      setCheck('rejected');
      try {
        await useAuthStore.getState().signOut();
      } catch {
        // Clear local state even if the network sign-out fails.
      }
      clearBrowserStorage();
    })();
  }, [status]);

  if (status === 'loading') return <Centered text="Checking session…" />;
  if (status === 'unauthenticated') return <AdminSignIn notice={notice} />;
  if (check === 'admin') return <>{children}</>;
  return <Centered text="Checking your account…" />;
}
