import { Link, usePathname } from 'expo-router';
import {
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
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/theme';

const ADMIN_NAV_BREAKPOINT = 768;

type AdminLink = {
  id: 'dashboard' | 'users' | 'content';
  label: string;
  href: string;
  icon: LucideIcon;
};

const ADMIN_LINKS: AdminLink[] = [
  { id: 'dashboard', label: 'Overview', href: '/admin', icon: LayoutDashboard },
  { id: 'users', label: 'Users', href: '/admin/users', icon: Users },
  { id: 'content', label: 'Content', href: '/admin/content', icon: FolderOpen },
];

/**
 * Admin-only application chrome. The sidebar never unmounts: wide viewports
 * get labels, narrow viewports get a permanent icon rail. No student drawer,
 * profile summary, XP or "back to app" escape hatch lives here.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const signOut = useAuthStore((state) => state.signOut);
  const { colors, radii } = useTheme();
  const expanded = width >= ADMIN_NAV_BREAKPOINT;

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

  const navItem = (item: AdminLink) => {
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
          expanded ? styles.sideItem : styles.railItem,
          {
            borderRadius: radii.sm,
            backgroundColor: active ? colors.brandPrimarySoft : 'transparent',
          },
        ]}>
        <Icon
          size={expanded ? 18 : 20}
          color={active ? colors.brandPrimary : colors.textSecondary}
          strokeWidth={1.8}
        />
        {expanded ? (
          <Text
            variant="bodySmallMedium"
            numberOfLines={1}
            style={{ color: active ? colors.brandPrimary : colors.textSecondary }}>
            {item.label}
          </Text>
        ) : null}
      </Link>
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.rootRow}>
        <View
          testID="admin-sidebar"
          accessibilityLabel="Admin console navigation"
          style={[
            styles.sidebar,
            expanded ? styles.sidebarExpanded : styles.sidebarRail,
            {
              backgroundColor: colors.surface,
              borderRightColor: colors.border,
            },
          ]}>
          <View style={expanded ? styles.brandRow : styles.railBrand}>
            <View style={[styles.brandMark, { backgroundColor: colors.brandPrimary }]}>
              <ShieldCheck size={18} color={colors.onPrimary} strokeWidth={2} />
            </View>
            {expanded ? (
              <View style={styles.brandCopy}>
                <Text variant="subtitle">CodeBro</Text>
                <Text variant="label" color="textTertiary">
                  ADMIN CONSOLE
                </Text>
              </View>
            ) : null}
          </View>

          {expanded ? (
            <Text variant="label" color="textTertiary" style={styles.navHeading}>
              MANAGE
            </Text>
          ) : null}
          <View style={styles.sideLinks}>{ADMIN_LINKS.map(navItem)}</View>

          <View style={styles.sideFooter}>
            {expanded ? (
              <View style={[styles.sessionCard, { backgroundColor: colors.surfaceSecondary }]}>
                <Text variant="caption" color="textSecondary">
                  Session
                </Text>
                <Text variant="bodySmallMedium">Administrator</Text>
              </View>
            ) : null}
            <Pressable
              testID="admin-sign-out"
              accessibilityRole="button"
              accessibilityLabel="Sign out of admin"
              onPress={handleSignOut}
              style={[
                expanded ? styles.footerItem : styles.railItem,
                { borderRadius: radii.sm },
              ]}>
              <LogOut size={18} color={colors.danger} strokeWidth={1.8} />
              {expanded ? (
                <Text variant="bodySmallMedium" color="danger">
                  Sign out
                </Text>
              ) : null}
            </Pressable>
          </View>
        </View>
        <View style={styles.content}>{children}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rootRow: { flex: 1, flexDirection: 'row' },
  sidebar: {
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    paddingBottom: 16,
  },
  sidebarExpanded: { width: 224, paddingHorizontal: 14 },
  sidebarRail: { width: 64, paddingHorizontal: 8, alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  railBrand: { alignItems: 'center', justifyContent: 'center', width: 48 },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCopy: { gap: 1 },
  navHeading: { marginTop: 24, marginBottom: 8, paddingHorizontal: 8 },
  sideLinks: { gap: 4, width: '100%' },
  sideItem: {
    width: '100%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
  },
  railItem: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideFooter: { marginTop: 'auto', gap: 4, width: '100%', alignItems: 'center' },
  sessionCard: {
    width: '100%',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
  },
  footerItem: {
    width: '100%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
  },
  content: { flex: 1 },
});
