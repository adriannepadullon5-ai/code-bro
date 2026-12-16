import { ShieldCheck } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { ADMIN_DESTINATIONS, isAdminDestinationActive } from '@admin/lib/admin-navigation';
import { useTheme } from '@/theme';

import { AdminNavItem } from './admin-nav-item';

export type AdminSidebarProps = {
  pathname: string;
  displayName: string;
};

/** Fixed, labelled console navigation for viewports 768px and wider. */
export function AdminSidebar({ pathname, displayName }: AdminSidebarProps) {
  const { colors, scheme } = useTheme();
  const onAccent = scheme === 'dark' ? colors.background : colors.onPrimary;

  return (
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
      <View style={styles.brand}>
        <View style={[styles.brandMark, { backgroundColor: colors.adminAccent }]}>
          <ShieldCheck size={20} color={onAccent} strokeWidth={2} />
        </View>
        <View style={styles.brandCopy}>
          <Text variant="subtitle">CodeBro</Text>
          <Text variant="label" color="textTertiary" maxFontSizeMultiplier={2}>
            ADMIN CONSOLE
          </Text>
        </View>
      </View>

      <Text variant="label" color="textTertiary" style={styles.heading} maxFontSizeMultiplier={2}>
        MANAGE
      </Text>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.links}>
        {ADMIN_DESTINATIONS.map((item) => (
          <AdminNavItem
            key={item.id}
            item={item}
            testID={`admin-nav-${item.id}`}
            selected={isAdminDestinationActive(pathname, item.href)}
          />
        ))}
      </ScrollView>

      <View style={[styles.session, { borderTopColor: colors.border }]}>
        <Text
          variant="bodySmallMedium"
          numberOfLines={1}
          ellipsizeMode="tail"
          maxFontSizeMultiplier={2}
          style={styles.name}>
          {displayName}
        </Text>
        <View
          testID="admin-admin-chip"
          accessibilityRole="text"
          accessibilityLabel="Administrator role"
          style={[styles.chip, { backgroundColor: colors.adminAccent }]}>
          <Text
            variant="label"
            maxFontSizeMultiplier={2}
            style={[styles.chipLabel, { color: onAccent }]}>
            ADMIN
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 240,
    minWidth: 240,
    height: '100%',
    flexDirection: 'column',
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 14,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  brand: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCopy: {
    flexShrink: 1,
    gap: 1,
  },
  heading: {
    marginTop: 24,
    marginBottom: 8,
    paddingHorizontal: 14,
  },
  links: {
    gap: 4,
  },
  session: {
    marginTop: 'auto',
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  name: {
    flexShrink: 1,
    minWidth: 0,
  },
  chip: {
    minHeight: 28,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  chipLabel: {
    letterSpacing: 0.6,
  },
});
