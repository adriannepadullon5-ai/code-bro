import { useMemo } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CodeBroMark, Wordmark } from '@/components/brand';
import { Avatar, Text } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { playerName } from '@/lib/username';
import {
  isDrawerGestureAllowed,
  navigationDestinations,
  type NavDestination,
} from '@/lib/navigation-config';
import { useTheme } from '@/theme';

import {
  NAV_ICONS,
  NAV_ITEM_ICON_BOX,
  NAV_TEXT_LINE_HEIGHT,
  NavItem,
  navAndroidTextStyle,
} from './nav-item';
import type { NavProfile } from './types';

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
  const { colors, sizes } = useTheme();
  const insets = useSafeAreaInsets();
  const destinations = navigationDestinations(isAdmin);
  const gestureAllowed = isDrawerGestureAllowed(pathname);
  const displayName = playerName(profile, 'Learner');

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
    const active = item.href ? pathname === item.href || pathname.startsWith(`${item.href}/`) : false;

    if (item.action === 'signOut') {
      return (
        <NavItem
          key={item.id}
          icon={NAV_ICONS.signOut}
          label={item.label}
          testID="nav-sign-out"
          tone="danger"
          onPress={handleSignOut}
          style={styles.signOut}
        />
      );
    }

    return (
      <NavItem
        key={item.id}
        icon={NAV_ICONS[item.icon]}
        label={item.label}
        testID={`nav-item-${item.id}`}
        href={item.href ?? '/home'}
        selected={active}
        onPress={onClose}
      />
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
                // The panel itself is full bleed; only its content respects
                // the status bar, navigation bar and display cutouts.
                paddingTop: insets.top + 16,
                paddingBottom: insets.bottom + 16,
                paddingLeft: insets.left + 16,
                paddingRight: insets.right + 16,
              },
            ]}>
            <View style={styles.brand}>
              <CodeBroMark size={36} label="CodeBro" />
              <Wordmark size={20} />
            </View>
            <View
              testID="nav-profile-summary"
              style={[styles.header, { borderBottomColor: colors.border }]}>
              <View testID="nav-profile-avatar">
                <Avatar
                  initials={displayName.charAt(0).toUpperCase()}
                  size={sizes.avatar}
                  accessibilityLabel={`${displayName}'s avatar`}
                />
              </View>
              <View style={styles.headerDetails}>
                <View testID="nav-profile-name-box" style={styles.headerText}>
                  <Text
                    testID="nav-profile-name"
                    variant="subtitle"
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    maxFontSizeMultiplier={2}
                    style={[navAndroidTextStyle(), styles.headerLabel]}>
                    {displayName}
                  </Text>
                </View>
                <View testID="nav-profile-level-box" style={styles.headerText}>
                  <Text
                    testID="nav-profile-level"
                    variant="caption"
                    color="textSecondary"
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    maxFontSizeMultiplier={2}
                    style={[navAndroidTextStyle(), styles.headerLabel]}>
                    {`Level ${profile?.level ?? 1} · ${profile?.xp ?? 0} XP`}
                  </Text>
                </View>
              </View>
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
    zIndex: 3,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerDetails: {
    flexShrink: 1,
    gap: 2,
  },
  headerText: {
    height: NAV_ITEM_ICON_BOX,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerLabel: {
    lineHeight: NAV_TEXT_LINE_HEIGHT,
  },
  items: {
    gap: 4,
  },
  signOut: {
    marginTop: 8,
  },
});
