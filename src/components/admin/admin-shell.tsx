import { usePathname, useRouter } from 'expo-router';
import { Menu, ShieldCheck } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { confirmAction } from '@/lib/confirm';
import {
  adminNavigationMode,
  isAdminRootPath,
  resolveAdminBackAction,
} from '@/lib/admin-navigation';
import { useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';

import { AdminDrawer } from './admin-drawer';
import { AdminSidebar } from './admin-sidebar';

/**
 * Admin-only console chrome. No learner drawer, profile summary, XP or
 * "back to app" escape hatch lives here. Drawer state is above the breakpoint
 * switch so resizing or rotating never unmounts route content.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const router = useRouter();
  const profile = useProfile();
  const { colors, scheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuFocused, setMenuFocused] = useState(false);
  const mode = adminNavigationMode(width);
  const showDrawer = mode === 'drawer' && drawerOpen;
  const displayName = profile?.displayName?.trim() || 'Administrator';
  const onAccent = scheme === 'dark' ? colors.background : colors.onPrimary;

  const handleBack = () => {
    const action = resolveAdminBackAction({
      drawerOpen: showDrawer,
      canGoBack: router.canGoBack(),
      isRoot: isAdminRootPath(pathname),
    });

    if (action === 'close-drawer') {
      setDrawerOpen(false);
      return true;
    }
    if (action === 'go-back') {
      router.back();
      return true;
    }

    confirmAction({
      title: 'Exit console?',
      message: 'CodeBro will return to the start screen.',
      confirmLabel: 'Exit',
      onConfirm: () => router.replace('/'),
    });
    return true;
  };
  useHardwareBack(handleBack);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.rootRow}>
        {mode === 'sidebar' ? (
          <AdminSidebar pathname={pathname} displayName={displayName} />
        ) : null}

        <View style={styles.main}>
          {mode === 'drawer' ? (
            <View
              style={[
                styles.mobileHeader,
                {
                  backgroundColor: colors.surface,
                  borderBottomColor: colors.border,
                },
              ]}>
              <Pressable
                testID="admin-menu-button"
                accessibilityRole="button"
                accessibilityLabel="Open admin navigation"
                accessibilityState={{ expanded: showDrawer }}
                onPress={() => setDrawerOpen(true)}
                onFocus={() => setMenuFocused(true)}
                onBlur={() => setMenuFocused(false)}
                style={({ pressed }) => [
                  styles.menuButton,
                  {
                    borderColor: menuFocused ? colors.adminAccent : 'transparent',
                    backgroundColor: pressed ? colors.surfaceSecondary : 'transparent',
                  },
                ]}>
                <Menu size={24} color={colors.textPrimary} strokeWidth={2} />
              </Pressable>
              <View style={[styles.mobileMark, { backgroundColor: colors.adminAccent }]}>
                <ShieldCheck size={18} color={onAccent} strokeWidth={2} />
              </View>
              <View style={styles.mobileBrand}>
                <Text variant="subtitle" numberOfLines={1} maxFontSizeMultiplier={2}>
                  Admin Console
                </Text>
                <Text variant="label" color="textTertiary" maxFontSizeMultiplier={2}>
                  CODEBRO
                </Text>
              </View>
            </View>
          ) : null}

          <View testID="admin-content-frame" style={styles.contentFrame}>
            {children}
          </View>
        </View>
      </View>

      {showDrawer ? (
        <AdminDrawer
          pathname={pathname}
          displayName={displayName}
          onClose={() => setDrawerOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  rootRow: {
    flex: 1,
    flexDirection: 'row',
  },
  main: {
    flex: 1,
    overflow: 'hidden',
  },
  mobileHeader: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  menuButton: {
    width: 44,
    height: 44,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
  },
  mobileMark: {
    width: 32,
    height: 32,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  mobileBrand: {
    flexShrink: 1,
    minWidth: 0,
    gap: 1,
  },
  contentFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
  },
});
