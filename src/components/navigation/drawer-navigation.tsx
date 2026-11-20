import { Link } from 'expo-router';
import {
  BookOpen,
  FileText,
  Flame,
  House,
  LayoutDashboard,
  LogOut,
  Settings2,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CodeBroMark, Wordmark } from '@/components/brand';
import { Text } from '@/components/ui/text';
import { confirmAction } from '@/lib/confirm';
import {
  isDrawerGestureAllowed,
  navigationDestinations,
  type NavDestination,
} from '@/lib/navigation-config';
import { useTheme } from '@/theme';

import type { NavProfile } from './types';

const ICONS: Record<string, LucideIcon> = {
  home: House,
  learn: BookOpen,
  challenges: ShieldCheck,
  leaderboard: Trophy,
  streak: Flame,
  profile: UserRound,
  settings: Settings2,
  signOut: LogOut,
  admin: LayoutDashboard,
  users: Users,
  content: FileText,
};

export type DrawerNavigationProps = {
  open: boolean;
  isAdmin: boolean;
  profile: NavProfile;
  pathname: string;
  onOpen: () => void;
  onClose: () => void;
  onSignOut: () => void;
};

/**
 * Phone chrome: a permanently available drawer, a scrim, an edge-swipe strip
 * and a learner summary. Destinations use Expo Router links, so deep links and
 * history work without a second navigation tree.
 */
export function DrawerNavigation({
  open,
  isAdmin,
  profile,
  pathname,
  onOpen,
  onClose,
  onSignOut,
}: DrawerNavigationProps) {
  const { colors, radii, sizes } = useTheme();
  const destinations = navigationDestinations(isAdmin);
  const gestureAllowed = isDrawerGestureAllowed(pathname);

  const panHandlers = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => gestureAllowed,
        onMoveShouldSetPanResponder: (_event, gesture) =>
          gestureAllowed && Math.abs(gesture.dx) > 8 && Math.abs(gesture.dy) < 24,
        onPanResponderRelease: (_event, gesture) => {
          if (gestureAllowed && gesture.dx > 48) onOpen();
        },
      }).panHandlers,
    [gestureAllowed, onOpen],
  );

  const handleSignOut = () => {
    confirmAction({
      title: 'Sign out?',
      message: 'You can sign back in with the same email and password.',
      confirmLabel: 'Sign out',
      destructive: true,
      onConfirm: onSignOut,
    });
  };

  const renderItem = (item: NavDestination) => {
    const Icon = ICONS[item.icon] ?? House;
    const active = item.href ? pathname === item.href || pathname.startsWith(`${item.href}/`) : false;
    const label = active ? `${item.label}, current page, selected` : item.label;
    const content = (
      <>
        <Icon size={sizes.icon} color={active ? colors.navActive : colors.navInactive} strokeWidth={1.9} />
        <Text
          variant="bodyMedium"
          style={{ color: active ? colors.navActive : colors.textPrimary }}>
          {item.label}
        </Text>
      </>
    );
    const style = [styles.item, { backgroundColor: active ? colors.brandPrimarySoft : 'transparent' }];

    if (item.action === 'signOut') {
      return (
        <Pressable
          key={item.id}
          testID="nav-sign-out"
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={handleSignOut}
          style={[style, styles.signOut]}>
          {content}
        </Pressable>
      );
    }

    return (
      <Link
        key={item.id}
        href={item.href ?? '/home'}
        testID={`nav-item-${item.id}`}
        accessibilityRole="link"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={onClose}
        style={style}>
        {content}
      </Link>
    );
  };

  return (
    <>
      <View
        testID="nav-edge-swipe"
        accessibilityLabel={gestureAllowed ? 'Swipe from edge to open menu' : 'Edge swipe disabled'}
        {...panHandlers}
        style={styles.edge}
      />
      {open ? (
        <View style={[StyleSheet.absoluteFill, styles.overlay]}>
          <Pressable
            testID="nav-scrim"
            accessibilityRole="button"
            accessibilityLabel="Close navigation menu"
            onPress={onClose}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          />
          <View
            testID="nav-drawer"
            accessibilityLabel="Navigation menu"
            style={[
              styles.panel,
              {
                backgroundColor: colors.surface,
                borderRightColor: colors.border,
                paddingHorizontal: sizes.screenPadding,
              },
            ]}>
            <View style={styles.brand}>
              <CodeBroMark size={36} label="CodeBro" />
              <Wordmark size={20} />
            </View>
            <View
              testID="nav-profile-summary"
              style={[styles.summary, { borderBottomColor: colors.border, borderRadius: radii.md }]}>
              <Text variant="subtitle">{profile?.displayName ?? 'Learner'}</Text>
              <Text variant="caption" color="textSecondary">
                {`Level ${profile?.level ?? 1} · ${profile?.xp ?? 0} XP`}
              </Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.items}>
              {destinations.filter((item) => !item.action).map(renderItem)}
            </ScrollView>
            {destinations.filter((item) => item.action).map(renderItem)}
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // Keep the scrim and panel above route content on web, where a sibling with
  // z-index 0 would otherwise paint over an absolutely positioned overlay.
  overlay: {
    zIndex: 20,
  },
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 24,
    zIndex: 2,
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 300,
    maxWidth: '86%',
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingTop: 24,
    paddingBottom: 24,
    zIndex: 3,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  summary: {
    gap: 2,
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  items: {
    gap: 4,
  },
  item: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  signOut: {
    marginTop: 8,
  },
});
