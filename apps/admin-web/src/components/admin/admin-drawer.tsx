import { ShieldCheck } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { ADMIN_DESTINATIONS, isAdminDestinationActive } from '@admin/lib/admin-navigation';
import { useTheme } from '@/theme';

import { AdminNavItem } from './admin-nav-item';

export type AdminDrawerProps = {
  pathname: string;
  displayName: string;
  onClose: () => void;
};

/** Admin-only labelled drawer for viewports below 768px. No icon rail exists. */
export function AdminDrawer({ pathname, displayName, onClose }: AdminDrawerProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const onAccent = scheme === 'dark' ? colors.background : colors.onPrimary;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <Pressable
        testID="admin-drawer-scrim"
        accessibilityRole="button"
        accessibilityLabel="Close admin navigation"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
      />
      <View
        testID="admin-drawer"
        accessibilityLabel="Admin console navigation"
        style={[
          styles.panel,
          {
            backgroundColor: colors.surface,
            borderRightColor: colors.border,
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 16,
            paddingLeft: insets.left + 16,
            paddingRight: insets.right + 16,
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

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.links}>
          {ADMIN_DESTINATIONS.map((item) => (
            <AdminNavItem
              key={item.id}
              item={item}
              testID={`admin-drawer-nav-${item.id}`}
              selected={isAdminDestinationActive(pathname, item.href)}
              onPress={onClose}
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
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 20,
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 300,
    maxWidth: '86%',
    flexDirection: 'column',
    borderRightWidth: StyleSheet.hairlineWidth,
    zIndex: 3,
  },
  brand: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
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
