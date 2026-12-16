import { ScrollView, StyleSheet, View } from 'react-native';

import { AdminNavItem } from '@admin/components/admin';
import { Text } from '@/components/ui';
import { ADMIN_DESTINATIONS } from '@admin/lib/admin-navigation';
import { useTheme } from '@/theme';

/**
 * Development-only alignment fixture for the admin navigation row. The borders
 * expose the 24px icon and label boxes; the selected row itself is the 48px
 * pill. A phone screenshot is required before claiming native alignment.
 *
 * Kept outside `src/app/` so it is not itself an Expo Router route.
 */
export default function NavItemDebugScreen() {
  const { colors } = useTheme();

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { backgroundColor: colors.background }]}>
      <Text variant="h2">Admin nav alignment</Text>
      <Text variant="bodySmall" color="textSecondary" style={styles.helper}>
        Outlined boxes are 24×24. The selected row is a 48px pill with no extra
        top padding or margin. Capture this screen on a phone to verify native
        Android text metrics.
      </Text>
      <View style={styles.rows}>
        {ADMIN_DESTINATIONS.map((item, index) => (
          <AdminNavItem
            key={item.id}
            item={item}
            testID={`debug-admin-nav-${item.id}`}
            selected={index === 0}
            debugOutlines
            onPress={() => {}}
          />
        ))}
      </View>
      <Text variant="label" color="textSecondary" style={styles.section}>
        STATES
      </Text>
      <View style={styles.rows}>
        <AdminNavItem
          item={ADMIN_DESTINATIONS[1]!}
          testID="debug-admin-nav-idle"
          debugOutlines
          onPress={() => {}}
        />
        <AdminNavItem
          item={ADMIN_DESTINATIONS[1]!}
          testID="debug-admin-nav-selected"
          selected
          debugOutlines
          onPress={() => {}}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  helper: {
    marginTop: 6,
  },
  rows: {
    gap: 4,
    marginTop: 16,
  },
  section: {
    marginTop: 24,
  },
});
