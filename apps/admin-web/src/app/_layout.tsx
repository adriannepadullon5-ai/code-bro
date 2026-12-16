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
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';

import { AdminGate } from '@admin/components/admin-gate';
import { ConfigErrorScreen } from '@/components/config-error-screen';
import { isErrorMode, missingConfigKeys } from '@/services/env';
import { queryClient } from '@/services/query-client';
import { useAuthStore } from '@/store/auth-store';
import { ThemeProvider, useTheme } from '@/theme';

/**
 * Root layout for the admin website only. It deliberately has no splash screen,
 * offline sync, onboarding or learner redirects.
 * TODO (Phase 2): server-side admin gate before any admin screen mounts.
 */
export default function AdminRootLayout() {
  const pathname = usePathname();
  const { colors } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    RobotoMono_400Regular,
    RobotoMono_500Medium,
    RobotoMono_700Bold,
  });

  useEffect(() => {
    if (isErrorMode) return;
    void useAuthStore.getState().hydrate();
  }, []);

  useEffect(() => {
    // Set per-route page title for browser tabs
    const titles: Record<string, string> = {
      '/admin': 'Admin Console',
      '/admin/content': 'Content Library',
      '/admin/learners': 'Learners',
      '/admin/leaderboard': 'Leaderboard',
      '/admin/activity': 'Activity',
      '/admin/settings': 'Settings',
    };
    const title = titles[pathname] || 'Admin Console';
    document.title = title;
  }, [pathname]);

  if (!fontsLoaded && !fontError) return null;

  if (isErrorMode) {
    return (
      <SafeAreaProvider>
        <ThemeProvider>
          <ConfigErrorScreen missingKeys={missingConfigKeys} />
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AdminGate>
            <AdminNavigator />
          </AdminGate>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AdminNavigator() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}