import { Link, usePathname } from 'expo-router';
import {
  ArrowLeft,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { confirmAction } from '@/lib/confirm';
import { useAuthStore, useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';

const ADMIN_NAV_BREAKPOINT = 768;

type AdminLink = {
  id: 'dashboard' | 'users' | 'content';
  label: string;
  shortLabel: string;
  href: string;
  icon: LucideIcon;
};

const ADMIN_LINKS: AdminLink[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    shortLabel: 'Overview',
    href: '/admin',
    icon: LayoutDashboard,
  },
  { id: 'users', label: 'Users', shortLabel: 'Users', href: '/admin/users', icon: Users },
  {
    id: 'content',
    label: 'Content',
    shortLabel: 'Content',
    href: '/admin/content',
    icon: FolderOpen,
  },
];

/**
 * Admin-only application chrome. It deliberately does not use the learner
 * drawer/top bar: no level, XP, streak, or student navigation appears here.
 * Wide viewports get a permanent sidebar; phones get a compact console bar.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const profile = useProfile();
  const signOut = useAuthStore((state) => state.signOut);
  const { colors, radii } = useTheme();
  const wide = width >= ADMIN_NAV_BREAKPOINT;
  const displayName = profile?.displayName?.trim() || 'Administrator';

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const handleSignOut = () => {
    confirmAction({
      title: 'Sign out?',
      message: 'You can sign back in with the same admin account.',
      confirmLabel: 'Sign out',
      destructive: true,
      onConfirm: () => {
        void signOut();
      },
    });
  };

  const navItem = (item: AdminLink, compact = false) => {
    const active = isActive(item.href);
    const Icon = item.icon;
    const label = active ? `${item.label}, current page, selected` : item.label;

    return (
      <Link
        key={item.id}
        href={item.href}
        testID={`admin-nav-${item.id}`}
        accessibilityRole="link"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        style={[
          compact ? styles.compactItem : styles.sideItem,
          {
            borderRadius: radii.sm,
            backgroundColor: active ? colors.brandPrimarySoft : 'transparent',
          },
        ]}>
        <Icon
          size={18}
          color={active ? colors.brandPrimary : colors.textSecondary}
          strokeWidth={1.8}
        />
        <Text
          variant={compact ? 'captionMedium' : 'bodySmallMedium'}
          numberOfLines={1}
          style={{ color: active ? colors.brandPrimary : colors.textSecondary }}>
          {compact ? item.shortLabel : item.label}
        </Text>
      </Link>
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.root, { backgroundColor: colors.background }]}>
      {wide ? (
        <View style={styles.wideRoot}>
          <View
            testID="admin-sidebar"
            accessibilityLabel="Admin console navigation"
            style={[
              styles.sidebar,
              {
                backgroundColor: colors.surface,
                borderRightColor: colors.border,
              },
            ]}>
            <View style={styles.brandRow}>
              <View style={[styles.brandMark, { backgroundColor: colors.brandPrimary }]}>
                <ShieldCheck size={18} color={colors.onPrimary} strokeWidth={2} />
              </View>
              <View style={styles.brandCopy}>
                <Text variant="subtitle">CodeBro</Text>
                <Text variant="label" color="textTertiary">
                  ADMIN CONSOLE
                </Text>
              </View>
            </View>

            <Text variant="label" color="textTertiary" style={styles.navHeading}>
              MANAGE
            </Text>
            <View style={styles.sideLinks}>{ADMIN_LINKS.map((item) => navItem(item))}</View>

            <View style={styles.sideFooter}>
              <View style={[styles.sessionCard, { backgroundColor: colors.surfaceSecondary }]}>
                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  Signed in as
                </Text>
                <Text variant="bodySmallMedium" numberOfLines={1}>
                  {displayName}
                </Text>
              </View>
              <Link
                href="/home"
                testID="admin-back-to-app"
                accessibilityRole="link"
                accessibilityLabel="Back to learner app"
                style={styles.footerItem}>
                <ArrowLeft size={17} color={colors.textSecondary} strokeWidth={1.8} />
                <Text variant="bodySmallMedium" color="textSecondary">
                  Back to app
                </Text>
              </Link>
              <Pressable
                testID="admin-sign-out"
                accessibilityRole="button"
                accessibilityLabel="Sign out of admin"
                onPress={handleSignOut}
                style={styles.footerItem}>
                <LogOut size={17} color={colors.danger} strokeWidth={1.8} />
                <Text variant="bodySmallMedium" color="danger">
                  Sign out
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.content}>{children}</View>
        </View>
      ) : (
        <View style={styles.phoneRoot}>
          <View
            testID="admin-phone-bar"
            accessibilityLabel="Admin console header"
            style={[
              styles.phoneBar,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}>
            <View style={styles.phoneBrand}>
              <View style={[styles.brandMark, { backgroundColor: colors.brandPrimary }]}>
                <ShieldCheck size={16} color={colors.onPrimary} strokeWidth={2} />
              </View>
              <View>
                <Text variant="bodySmallMedium">Admin console</Text>
                <Text variant="label" color="textTertiary" numberOfLines={1}>
                  {displayName}
                </Text>
              </View>
            </View>
            <Link
              href="/home"
              testID="admin-back-to-app"
              accessibilityRole="link"
              accessibilityLabel="Back to learner app"
              style={[styles.phoneBack, { borderRadius: radii.sm }]}>
              <Text variant="captionMedium" color="textSecondary">
                App
              </Text>
            </Link>
          </View>
          <View
            testID="admin-phone-nav"
            accessibilityLabel="Admin console navigation"
            style={[
              styles.phoneNav,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}>
            {ADMIN_LINKS.map((item) => navItem(item, true))}
          </View>
          <View style={styles.content}>{children}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  wideRoot: { flex: 1, flexDirection: 'row' },
  sidebar: {
    width: 224,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 16,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCopy: { gap: 1 },
  navHeading: { marginTop: 24, marginBottom: 8, paddingHorizontal: 8 },
  sideLinks: { gap: 4 },
  sideItem: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
  },
  sideFooter: { marginTop: 'auto', gap: 4 },
  sessionCard: { gap: 2, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 10 },
  footerItem: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
  },
  phoneRoot: { flex: 1 },
  phoneBar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  phoneBrand: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  phoneBack: {
    minHeight: 44,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  phoneNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  compactItem: {
    minHeight: 40,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  content: { flex: 1 },
});
