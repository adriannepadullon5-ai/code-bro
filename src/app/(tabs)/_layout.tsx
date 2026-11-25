import { Stack } from 'expo-router';

import { AppShell } from '@/components/navigation';

/**
 * The group name is invisible in URLs. Every student destination shares this
 * responsive shell: a drawer on narrow screens and a top bar on wide ones.
 */
export default function TabsLayout() {
  return (
    <AppShell>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}>
        <Stack.Screen name="home" />
        <Stack.Screen name="learn" />
        <Stack.Screen name="programming" />
        <Stack.Screen name="challenges" />
        <Stack.Screen name="leaderboard" />
        <Stack.Screen name="streak" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="settings" />
      </Stack>
    </AppShell>
  );
}
