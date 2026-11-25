import { Link, type LinkProps } from 'expo-router';
import { ChevronDown, LogOut, Settings2, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CodeBroMark, Wordmark } from '@/components/brand';
import { Text } from '@/components/ui/text';
import { confirmAction } from '@/lib/confirm';
import { playerName } from '@/lib/username';
import {
  navigationDestinations,
  topLinkCapacity,
  type NavDestination,
} from '@/lib/navigation-config';
import { useTheme } from '@/theme';

import { NAV_ICONS, NAV_TEXT_LINE_HEIGHT, NavItem, navAndroidTextStyle } from './nav-item';
import type { NavProfile } from './types';

export type TopNavigationProps = {
  isAdmin: boolean;
  profile: NavProfile;
  pathname: string;
  width: number;
  onSignOut: () => void;
};

/** Web chrome: brand left, links centre, profile menu right, overflow on narrow windows. */
export function TopNavigation({ profile, pathname, width, onSignOut }: TopNavigationProps) {
  const { colors, radii, sizes } = useTheme();
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const displayName = playerName(profile, 'Learner');

  const destinations = navigationDestinations(false).filter((item) => item.href);
  const capacity = topLinkCapacity(width);
  const inline = destinations.slice(0, capacity);
  const overflow = destinations.slice(capacity);

  const handleSignOut = () => {
    setProfileOpen(false);
    confirmAction({
      title: 'Sign out?',
      message: 'You can sign back in with the same email and password.',
      confirmLabel: 'Sign out',
      destructive: true,
      onConfirm: onSignOut,
    });
  };

  const isActive = (item: NavDestination) =>
    Boolean(item.href && (pathname === item.href || pathname.startsWith(`${item.href}/`)));

  const focusStyle = (id: string) => ({
    borderWidth: 1,
    borderColor: focused === id ? colors.brandPrimary : 'transparent',
  });

  const link = (item: NavDestination, testID: string) => {
    const active = isActive(item);
    const label = active ? `${item.label}, current page, selected` : item.label;
    return (
      <Link
        key={`${testID}-${item.id}`}
        href={item.href ?? '/home'}
        testID={testID}
        accessibilityRole="link"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        {...({
          onFocus: () => setFocused(item.id),
          onBlur: () => setFocused(null),
        } as unknown as Pick<LinkProps, 'onPress'>)}
        style={[
          styles.link,
          focusStyle(item.id),
          { backgroundColor: active ? colors.brandPrimarySoft : 'transparent' },
        ]}>
        <Text
          variant="bodySmallMedium"
          maxFontSizeMultiplier={2}
          style={[
            styles.linkLabel,
            navAndroidTextStyle(),
            { color: active ? colors.navActive : colors.textSecondary },
          ]}>
          {item.label}
        </Text>
      </Link>
    );
  };

  return (
    <View
      testID="top-nav"
      accessibilityLabel="Main navigation"
      style={[
        styles.bar,
        {
          backgroundColor: colors.navBackground,
          borderBottomColor: colors.border,
          minHeight: sizes.headerHeight,
        },
      ]}>
      <View style={styles.inner}>
        <Link
          href="/home"
          testID="top-nav-brand"
          accessibilityRole="link"
          accessibilityLabel="CodeBro home"
          style={styles.brand}>
          <CodeBroMark size={26} />
          <Wordmark size={18} />
        </Link>

        <View style={styles.links} accessibilityLabel="Main links">
          {inline.map((item) => link(item, `top-nav-link-${item.id}`))}
          {overflow.length > 0 ? (
            <View>
              <Pressable
                testID="top-nav-overflow"
                accessibilityRole="button"
                accessibilityLabel="More navigation links"
                accessibilityState={{ expanded: overflowOpen }}
                onPress={() => {
                  setOverflowOpen((value) => !value);
                  setProfileOpen(false);
                }}
                style={[styles.link, focusStyle('overflow')]}>
                <Text variant="bodySmallMedium" color="textSecondary">
                  More
                </Text>
                <ChevronDown size={14} color={colors.textSecondary} />
              </Pressable>
              {overflowOpen ? (
                <View
                  testID="top-nav-overflow-menu"
                  style={[
                    styles.menu,
                    {
                      backgroundColor: colors.surface,
                      borderRadius: radii.md,
                      borderColor: colors.border,
                    },
                  ]}>
                  {overflow.map((item) => (
                    <NavItem
                      key={item.id}
                      icon={NAV_ICONS[item.icon]}
                      label={item.label}
                      testID={`top-nav-menu-${item.id}`}
                      href={item.href}
                      selected={isActive(item)}
                      onFocus={() => setFocused(item.id)}
                      onBlur={() => setFocused(null)}
                      style={focusStyle(item.id)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.profile}>
          <Pressable
            testID="top-nav-profile"
            accessibilityRole="button"
            accessibilityLabel={`Profile menu for ${displayName}`}
            accessibilityState={{ expanded: profileOpen }}
            onPress={() => {
              setProfileOpen((value) => !value);
              setOverflowOpen(false);
            }}
            style={[styles.profileButton, focusStyle('profile')]}>
            <UserRound size={18} color={colors.textPrimary} />
            <Text variant="bodySmallMedium" numberOfLines={1} style={styles.profileName}>
              {displayName}
            </Text>
            <ChevronDown size={14} color={colors.textSecondary} />
          </Pressable>
          {profileOpen ? (
            <View
              testID="top-nav-profile-menu"
              style={[
                styles.menu,
                styles.profileMenu,
                {
                  backgroundColor: colors.surface,
                  borderRadius: radii.md,
                  borderColor: colors.border,
                },
              ]}>
              <Text variant="caption" color="textSecondary" style={styles.menuHeading}>
                {`Level ${profile?.level ?? 1} · ${profile?.xp ?? 0} XP`}
              </Text>
              <NavItem
                icon={Settings2}
                label="Settings"
                testID="top-nav-menu-settings"
                href="/settings"
              />
              <NavItem
                icon={LogOut}
                label="Sign out"
                testID="top-nav-menu-sign-out"
                tone="danger"
                onPress={handleSignOut}
              />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  inner: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  links: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  link: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  linkLabel: {
    lineHeight: NAV_TEXT_LINE_HEIGHT,
  },
  profile: {
    position: 'relative',
  },
  profileButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  profileName: {
    maxWidth: 120,
  },
  menu: {
    position: 'absolute',
    top: 48,
    right: 0,
    minWidth: 190,
    padding: 8,
    zIndex: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  profileMenu: {
    gap: 2,
  },
  menuHeading: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  menuItem: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
});
