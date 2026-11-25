import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  RobotoMono_400Regular,
  RobotoMono_500Medium,
  RobotoMono_700Bold,
} from '@expo-google-fonts/roboto-mono';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfigErrorScreen } from '@/components/config-error-screen';
import { StartupErrorBoundary, StartupErrorScreen } from '@/components/startup-error-boundary';
import { adminRouteRedirect, learnerRouteRedirect } from '@/lib/admin-access';
import { logStartupStage } from '@/lib/startup-logger';
import { isErrorMode, missingConfigKeys } from '@/services/env';
import { queryClient } from '@/services/query-client';
import { needsOnboarding, useAuthStore, useProfile } from '@/store/auth-store';
import { useOfflineSync } from '@/hooks/use-offline-sync';
import { useAppForegroundRevalidation } from '@/hooks/use-app-foreground-revalidation';
import { useContentVersionCheck } from '@/hooks/use-content-version';
import { useSettingsHydrated } from '@/store/use-settings-hydrated';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {
  // The native splash may already be hidden during fast refresh.
});

/** A stuck font/settings/auth gate must never keep the native splash up. */
const BOOT_GATE_TIMEOUT_MS = 8000;

export default function RootLayout() {
  const router = useRouter();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    RobotoMono_400Regular,
    RobotoMono_500Medium,
    RobotoMono_700Bold,
  });
  const settingsHydrated = useSettingsHydrated();
  const authStatus = useAuthStore((state) => state.status);
  const [bootGateTimedOut, setBootGateTimedOut] = useState(false);
  const [startupFailed, setStartupFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const splashDismissed = useRef(false);

  const ready = (fontsLoaded || Boolean(fontError)) && settingsHydrated && authStatus !== 'loading';
  const canDismissBoot = ready || isErrorMode || startupFailed || bootGateTimedOut;

  useEffect(() => {
    logStartupStage('env checked');
    if (isErrorMode) logStartupStage('config error');
    const timer = setTimeout(() => {
      logStartupStage('boot gate timed out');
      setBootGateTimedOut(true);
      if (useAuthStore.getState().status === 'loading') {
        useAuthStore.setState({ status: 'unauthenticated', session: null });
      }
    }, BOOT_GATE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      try {
        await useAuthStore.getState().hydrate();
      } catch {
        if (cancelled) return;
        logStartupStage('startup failed');
        setStartupFailed(true);
      }
    };

    void start();
    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  // Queued writes only replay after hydration has produced an authenticated user.
  useOfflineSync(authStatus === 'authenticated');
  useAppForegroundRevalidation();

  useEffect(() => {
    if (!canDismissBoot || splashDismissed.current) return;
    splashDismissed.current = true;

    let cancelled = false;
    const dismiss = async () => {
      try {
        // Every startup path above is bounded; this block stays intentionally empty.
      } finally {
        if (!cancelled) {
          await SplashScreen.hideAsync().catch(() => {});
          logStartupStage('boot dismissed');
        }
      }
    };

    void dismiss();
    return () => {
      cancelled = true;
    };
  }, [canDismissBoot]);

  const retryStartup = useCallback(() => {
    setStartupFailed(false);
    setBootGateTimedOut(false);
    setRetryCount((count) => count + 1);
    useAuthStore.setState({ status: 'loading', session: null, error: null });
    router.replace('/');
  }, [router]);

  let content;

  // Configuration errors are shown before the router mounts so a missing
  // Supabase URL or anon key never falls through to a half-working app.
  if (isErrorMode) {
    content = (
      <SafeAreaProvider>
        <ThemeProvider>
          <ConfigErrorScreen missingKeys={missingConfigKeys} />
        </ThemeProvider>
      </SafeAreaProvider>
    );
  } else if (startupFailed) {
    content = (
      <SafeAreaProvider>
        <ThemeProvider>
          <StartupErrorScreen onRetry={retryStartup} />
        </ThemeProvider>
      </SafeAreaProvider>
    );
  } else {
    content = (
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <ThemedStatusBar />
            <RootNavigator />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  return (
    <StartupErrorBoundary key={retryCount} onRetry={retryStartup}>
      {content}
    </StartupErrorBoundary>
  );
}

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

function RootNavigator() {
  const { colors } = useTheme();
  const router = useRouter();
  const segments = useSegments();
  const status = useAuthStore((state) => state.status);
  const profile = useProfile();
  const onboard = needsOnboarding(profile);

  // Invalidate cached content when an admin changes it while this device runs.
  useContentVersionCheck();

  useEffect(() => {
    if (status === 'loading') return;

    const segment = segments[0];
    // The boot screen picks the first route after its splash delay.
    if (!segment) return;

    const inAuthGroup = segment === '(auth)';
    const onOnboarding = segment === 'onboarding';
    const isAdmin = Boolean(profile?.isAdmin);

    const wrongAdminRoute = adminRouteRedirect({ segment, status, isAdmin });
    if (wrongAdminRoute) {
      router.replace(wrongAdminRoute);
      return;
    }

    // Admins skip onboarding and never render learner chrome. This is route
    // convenience only; every admin RPC still checks is_admin on the server.
    const learnerRedirect = learnerRouteRedirect({ segments, status, isAdmin });
    if (learnerRedirect) {
      router.replace(learnerRedirect);
      return;
    }

    if (status === 'unauthenticated') {
      if (!inAuthGroup) router.replace('/(auth)/welcome');
      return;
    }

    if (onboard) {
      if (!onOnboarding) router.replace('/onboarding');
      return;
    }

    if (inAuthGroup || onOnboarding) {
      router.replace('/(tabs)/home');
    }
  }, [onboard, profile?.isAdmin, router, segments, status]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}>
      <Stack.Screen name="index" options={{ animation: 'fade' }} />
      <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="admin" />
      <Stack.Screen name="module/[moduleId]" />
      <Stack.Screen name="programming/[language]" />
      <Stack.Screen name="lesson/[lessonId]" />
      <Stack.Screen name="exercise/[exerciseId]" />
      <Stack.Screen name="challenge/[challengeId]" />
      <Stack.Screen name="quiz/[quizId]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}
