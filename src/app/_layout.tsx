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
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfigErrorScreen } from '@/components/config-error-screen';
import { adminRouteRedirect } from '@/lib/admin-access';
import { isErrorMode, missingSupabaseKeys } from '@/services/env';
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

export default function RootLayout() {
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
  const ready = (fontsLoaded || Boolean(fontError)) && settingsHydrated && authStatus !== 'loading';

  useEffect(() => {
    useAuthStore.getState().hydrate();
  }, []);

  // Replay progress writes that were queued while offline, and revalidate the
  // shared progress snapshot whenever the app returns to the foreground.
  useOfflineSync();
  useAppForegroundRevalidation();

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  // Configuration errors are shown before the router mounts so a missing
  // Supabase URL or anon key never falls through to a half-working app.
  if (isErrorMode) {
    return (
      <SafeAreaProvider>
        <ThemeProvider>
          <ConfigErrorScreen missingKeys={missingSupabaseKeys} />
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  return (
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

    if (status === 'unauthenticated') {
      if (!inAuthGroup) router.replace('/(auth)/welcome');
      return;
    }

    if (onboard) {
      if (!onOnboarding) router.replace('/onboarding');
      return;
    }

    const adminRedirect = adminRouteRedirect({
      segment,
      status,
      isAdmin: Boolean(profile?.isAdmin),
    });
    if (adminRedirect) {
      router.replace(adminRedirect);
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
      <Stack.Screen name="settings" />
      <Stack.Screen name="admin/index" />
      <Stack.Screen name="admin/content/index" />
      <Stack.Screen name="leaderboard" />
      <Stack.Screen name="streak" />
      <Stack.Screen name="module/[moduleId]" />
      <Stack.Screen name="lesson/[lessonId]" />
      <Stack.Screen name="exercise/[exerciseId]" />
      <Stack.Screen name="challenge/[challengeId]" />
      <Stack.Screen name="quiz/[quizId]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}
