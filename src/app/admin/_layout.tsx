import { Stack } from 'expo-router';

import { AppShell } from '@/components/navigation';

/** Admin destinations reuse the same responsive drawer/top-bar system. */
export default function AdminLayout() {
  return (
    <AppShell>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
    </AppShell>
  );
}
