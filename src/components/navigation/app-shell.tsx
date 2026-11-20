import { usePathname, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { BackHandler, Platform, useWindowDimensions, View } from 'react-native';

import { useHardwareBack } from '@/hooks/use-hardware-back';
import { confirmAction } from '@/lib/confirm';
import {
  isRootScreen,
  navigationModeForWidth,
  resolveBackAction,
} from '@/lib/navigation-config';
import { useAuthStore, useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';

import { DrawerNavigation } from './drawer-navigation';
import { NavChromeProvider } from './nav-chrome-context';
import { TopNavigation } from './top-navigation';

/**
 * One shell for every authenticated destination. The layout mode follows the
 * live window width, so resizing or rotating switches chrome without unmounting
 * the route tree. Drawer state lives here, above the switch, so it survives a
 * breakpoint change.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const mode = navigationModeForWidth(width);
  const pathname = usePathname();
  const router = useRouter();
  const profile = useProfile();
  const signOut = useAuthStore((state) => state.signOut);
  const { colors } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const handleSignOut = useCallback(() => {
    void signOut()
      .then(() => router.replace('/(auth)/welcome'))
      .catch(() => {});
  }, [router, signOut]);

  const handleBack = useCallback(() => {
    const action = resolveBackAction({
      drawerOpen,
      canGoBack: router.canGoBack(),
      isRoot: isRootScreen(pathname),
    });
    if (action === 'close-drawer') {
      setDrawerOpen(false);
      return true;
    }
    if (action === 'go-back') {
      router.back();
      return true;
    }
    if (action === 'confirm-exit') {
      confirmAction({
        title: 'Exit CodeBro?',
        message: 'You are on a home screen. Do you want to leave the app?',
        confirmLabel: 'Exit',
        destructive: true,
        onConfirm: () => {
          if (Platform.OS !== 'web') BackHandler.exitApp();
        },
      });
      return true;
    }
    return false;
  }, [drawerOpen, pathname, router]);

  useHardwareBack(handleBack, Platform.OS !== 'web');

  const content = <View style={{ flex: 1 }}>{children}</View>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {mode === 'drawer' ? (
        <DrawerNavigation
          open={drawerOpen}
          isAdmin={Boolean(profile?.isAdmin)}
          profile={profile}
          pathname={pathname}
          onOpen={openDrawer}
          onClose={closeDrawer}
          onSignOut={handleSignOut}
        />
      ) : (
        <TopNavigation
          isAdmin={Boolean(profile?.isAdmin)}
          profile={profile}
          pathname={pathname}
          width={width}
          onSignOut={handleSignOut}
        />
      )}
      {mode === 'drawer' ? (
        <NavChromeProvider openDrawer={openDrawer}>{content}</NavChromeProvider>
      ) : (
        content
      )}
    </View>
  );
}
