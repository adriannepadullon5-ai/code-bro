import { Stack } from 'expo-router';

import { AdminShell } from '@admin/components/admin';

/** Admin routes run inside their own console chrome, separate from learner navigation. */
export default function AdminLayout() {
  return (
    <AdminShell>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
    </AdminShell>
  );
}
