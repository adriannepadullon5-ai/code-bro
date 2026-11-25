import { Link, type LinkProps } from 'expo-router';
import {
  BookOpen,
  CodeXml,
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
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme';

/** Geometry shared by the phone drawer and the web menu entries. */
export const NAV_ITEM_HEIGHT = 48;
export const NAV_ITEM_ICON_BOX = 24;
export const NAV_ITEM_GAP = 16;
export const NAV_ITEM_PADDING = 16;
export const NAV_ICON_SIZE = 24;
export const NAV_ICON_STROKE_WIDTH = 2;
export const NAV_TEXT_LINE_HEIGHT = 20;

/**
 * Android adds font padding above and below glyphs by default. That extra
 * leading is invisible in a web screenshot but shifts text away from an icon
 * centreline on a real device. Computed per render so native tests can force
 * `Platform.OS` to `android`.
 */
export function navAndroidTextStyle(): TextStyle {
  return Platform.OS === 'android'
    ? {
        includeFontPadding: false,
        textAlignVertical: 'center',
        // A minimum keeps the 24px centreline at normal scale but lets the
        // label grow at 200% font scale instead of clipping.
        minHeight: NAV_ITEM_ICON_BOX,
      }
    : {};
}

export const NAV_ICONS: Record<string, LucideIcon> = {
  home: House,
  learn: BookOpen,
  programming: CodeXml,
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

export type NavItemProps = {
  icon: LucideIcon;
  label: string;
  testID: string;
  href?: string;
  selected?: boolean;
  onPress?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  accessibilityLabel?: string;
  tone?: 'default' | 'danger';
  style?: StyleProp<ViewStyle>;
  /** Debug-only borders around the icon and label boxes. */
  debugOutlines?: boolean;
};

/**
 * One row for every navigation surface: a fixed icon box and a single-line
 * label on a shared centreline. The 24px radius makes the 48px selected pill a
 * true pill, and the fixed height keeps alternating rows from shifting when an
 * item becomes selected.
 */
export function NavItem({
  icon: Icon,
  label,
  testID,
  href,
  selected = false,
  onPress,
  onFocus,
  onBlur,
  accessibilityLabel,
  tone = 'default',
  style,
  debugOutlines = false,
}: NavItemProps) {
  const { colors } = useTheme();
  const danger = tone === 'danger';
  const iconColor = selected ? colors.navActive : danger ? colors.danger : colors.navInactive;
  const labelColor = selected ? colors.navActive : danger ? colors.danger : colors.textPrimary;
  const outline = debugOutlines ? [styles.debugBox, { borderColor: colors.brandAccent }] : null;
  const content = (
    <>
      <View testID={`${testID}-icon`} style={[styles.iconBox, outline]}>
        <Icon
          testID={`${testID}-glyph`}
          size={NAV_ICON_SIZE}
          strokeWidth={NAV_ICON_STROKE_WIDTH}
          color={iconColor}
        />
      </View>
      <View testID={`${testID}-label-box`} style={[styles.labelBox, outline]}>
        <Text
          testID={`${testID}-label`}
          variant="bodyMedium"
          numberOfLines={1}
          ellipsizeMode="tail"
          maxFontSizeMultiplier={2}
          style={[styles.label, navAndroidTextStyle(), { color: labelColor }]}>
          {label}
        </Text>
      </View>
    </>
  );
  const itemStyle = [
    styles.item,
    { backgroundColor: selected ? colors.brandPrimarySoft : 'transparent' },
    style,
  ];
  const a11yLabel = accessibilityLabel ?? (selected ? `${label}, current page, selected` : label);

  if (!href) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        onPress={onPress}
        style={itemStyle}>
        {content}
      </Pressable>
    );
  }

  return (
    <Link
      href={href}
      testID={testID}
      accessibilityRole="link"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      {...({
        onFocus,
        onBlur,
      } as unknown as Pick<LinkProps, 'onPress'>)}
      style={itemStyle}>
      {content}
    </Link>
  );
}

const styles = StyleSheet.create({
  item: {
    // Expo Router's Link renders an <a> with display:block by default on web.
    display: 'flex',
    height: NAV_ITEM_HEIGHT,
    minHeight: NAV_ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: NAV_ITEM_GAP,
    paddingHorizontal: NAV_ITEM_PADDING,
    borderRadius: NAV_ITEM_HEIGHT / 2,
  },
  iconBox: {
    width: NAV_ITEM_ICON_BOX,
    height: NAV_ITEM_ICON_BOX,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The label starts with the same 24px centreline as the icon box, but can
  // grow at 200% font scale. `justifyContent` centres the text on platforms
  // that ignore `textAlignVertical`; Android also gets the explicit Text props.
  labelBox: {
    minHeight: NAV_ITEM_ICON_BOX,
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  label: {
    flexShrink: 1,
    minWidth: 0,
    lineHeight: NAV_TEXT_LINE_HEIGHT,
  },
  debugBox: {
    borderWidth: 1,
  },
});
