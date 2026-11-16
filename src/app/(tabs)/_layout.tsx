import { useIsFocused, usePathname, useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useCallback } from 'react';

import { BottomNav } from '@/components/bottom-nav';
import { useHardwareBack } from '@/hooks/use-hardware-back';

export default function TabsLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const isFocused = useIsFocused();

  const handleBack = useCallback(() => {
    if (pathname !== '/home') {
      router.navigate('/(tabs)/home');
      return true;
    }
    return false;
  }, [pathname, router]);

  useHardwareBack(handleBack, isFocused);

  return (
    <Tabs
      tabBar={(props) => <BottomNav {...props} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="learn" options={{ title: 'Learn' }} />
      <Tabs.Screen name="challenges" options={{ title: 'Challenges' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
