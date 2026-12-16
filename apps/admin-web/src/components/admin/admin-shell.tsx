import { usePathname, useRouter } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { adminNavigationMode } from '@admin/lib/admin-navigation';
import { confirmAction } from '@/lib/confirm';
import { useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';

import { AdminSidebar } from './admin-sidebar';

/**
 * Admin-only console chrome. No learner drawer, profile summary, XP or
 * "back to app" escape hatch lives here. Mode switches at the responsive
 * breakpoints defined in admin-navigation.ts and admin-layout.ts.
 * Below 900px the narrow notice is shown instead of navigation.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const router = useRouter();
  const profile = useProfile();
  const { colors, scheme } = useTheme();
  const mode = adminNavigationMode(width) as 'sidebar' | 'narrow';
  const displayName = profile?.displayName?.trim() || 'Administrator';
  const onAccent = scheme === 'dark' ? colors.background : colors.onPrimary;

  const handleBack = () => {
    // Below 900px only: offer sign-in rather than confirm-exit.
    confirmAction({
      title: 'Exit console?',
      message: 'CodeBro will return to the sign-in screen.',
      confirmLabel: 'Sign out',
      destructive: true,
      onConfirm: () => {
        void router.replace('/(auth)/welcome');
      },
    });
    return true;
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.root, { backgroundColor: colors.background }]}>
      {mode === 'narrow' ? (
        <View testID="narrow-notice" style={styles.narrowRoot}>
          <Text variant="bodySmall" color="textSecondary" align="center">
            Please use a computer to open the admin console.
          </Text>
        </View>
      ) : (
        <View style={styles.rootRow}>
          <AdminSidebar pathname={pathname} displayName={displayName} />

          <View style={styles.main}>
            <View testID="admin-content-frame" style={styles.contentFrame}>
              {children}
            </View>
          </View>
        </View>
      )}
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
    minWidth: 0,
  },
  main: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  contentFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 1440,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  narrowRoot: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
