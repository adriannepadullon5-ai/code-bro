import { Link, type LinkProps } from 'expo-router';
import {
  FolderOpen,
  LayoutDashboard,
  ScrollText,
  Settings2,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Text } from '@/components/ui/text';
import type { AdminDestination } from '@admin/lib/admin-navigation';
import { useTheme } from '@/theme';

export const ADMIN_NAV_HEIGHT = 48;
export const ADMIN_ICON_BOX = 24;
export const ADMIN_NAV_GAP = 14;
export const ADMIN_NAV_PADDING = 14;
export const ADMIN_TEXT_LINE_HEIGHT = 20;

const ADMIN_ICONS: Record<AdminDestination['icon'], LucideIcon> = {
  dashboard: LayoutDashboard,
  content: FolderOpen,
  learners: Users,
  leaderboard: Trophy,
  activity: ScrollText,
  settings: Settings2,
};

function adminAndroidTextStyle(): TextStyle {
  return Platform.OS === 'android'
    ? {
        includeFontPadding: false,
        textAlignVertical: 'center',
        minHeight: ADMIN_ICON_BOX,
      }
    : {};
}

export type AdminNavItemProps = {
  item: AdminDestination;
  testID: string;
  selected?: boolean;
  onPress?: () => void;
  debugOutlines?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Labelled console row with the same centred geometry on web and Android. */
export function AdminNavItem({
  item,
  testID,
  selected = false,
  onPress,
  debugOutlines = false,
  style,
}: AdminNavItemProps) {
  const { colors, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  const Icon = ADMIN_ICONS[item.icon];
  const contrastText = scheme === 'dark' ? colors.background : colors.onPrimary;
  const idleText = colors.textSecondary;
  const outline = debugOutlines ? [styles.debugBox, { borderColor: colors.adminAccent }] : null;
  const a11yLabel = selected ? `${item.label}, current page, selected` : item.label;

  return (
    <Link
      href={item.href}
      testID={testID}
      accessibilityRole="link"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      {...({
        onFocus: () => setFocused(true),
        onBlur: () => setFocused(false),
        'aria-current': selected ? 'page' : undefined,
      } as unknown as Pick<LinkProps, 'onPress'>)}
      style={[
        styles.item,
        {
          backgroundColor: selected ? colors.adminAccent : 'transparent',
          borderColor: focused ? colors.adminAccent : 'transparent',
        },
        style,
      ]}>
      <View testID={`${testID}-icon`} style={[styles.iconBox, outline]}>
        <Icon
          size={ADMIN_ICON_BOX}
          strokeWidth={2}
          color={selected ? contrastText : idleText}
        />
      </View>
      <View testID={`${testID}-label-box`} style={[styles.labelBox, outline]}>
        <Text
          testID={`${testID}-label`}
          variant="bodyMedium"
          numberOfLines={1}
          ellipsizeMode="tail"
          maxFontSizeMultiplier={2}
          style={[
            styles.label,
            adminAndroidTextStyle(),
            { color: selected ? contrastText : idleText },
          ]}>
          {item.label}
        </Text>
      </View>
    </Link>
  );
}

const styles = StyleSheet.create({
  item: {
    display: 'flex',
    height: ADMIN_NAV_HEIGHT,
    minHeight: ADMIN_NAV_HEIGHT,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: ADMIN_NAV_GAP,
    paddingHorizontal: ADMIN_NAV_PADDING,
    borderWidth: 1,
    borderRadius: ADMIN_NAV_HEIGHT / 2,
  },
  iconBox: {
    width: ADMIN_ICON_BOX,
    height: ADMIN_ICON_BOX,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelBox: {
    minHeight: ADMIN_ICON_BOX,
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  label: {
    flexShrink: 1,
    minWidth: 0,
    lineHeight: ADMIN_TEXT_LINE_HEIGHT,
  },
  debugBox: {
    borderWidth: 1,
  },
});
