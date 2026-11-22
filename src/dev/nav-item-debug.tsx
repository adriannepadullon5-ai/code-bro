import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NAV_ICONS, NavItem } from '@/components/navigation';
import { Text } from '@/components/ui';
import { navigationDestinations } from '@/lib/navigation-config';
import { useTheme } from '@/theme';

/**
 * Phone-only alignment fixture. The borders show the exact 24px icon box and
 * 24px label box used by the drawer, so a screenshot reveals any native text
 * metric drift that web geometry checks cannot see.
 *
 * Kept outside `src/app/` on purpose: it is not an Expo Router route and is
 * never imported by the app, so it cannot ship in a release bundle.
 */
export default function NavItemDebugScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const destinations = navigationDestinations(false).filter((item) => !item.action);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
          paddingLeft: insets.left + 16,
          paddingRight: insets.right + 16,
        },
      ]}>
      <Text variant="h2">Nav item alignment</Text>
      <Text variant="bodySmall" color="textSecondary" style={styles.helper}>
        Outlined boxes are 24×24. Icons are 24px at strokeWidth 2. The label line
        box is 20px, centred inside its outlined 24px box.
      </Text>
      <View style={styles.rows}>
        {destinations.map((item) => (
          <NavItem
            key={item.id}
            icon={NAV_ICONS[item.icon]}
            label={item.label}
            testID={`debug-nav-item-${item.id}`}
            debugOutlines
            onPress={() => {}}
          />
        ))}
      </View>
      <Text variant="label" color="textSecondary" style={styles.section}>
        SELECTED + DANGER
      </Text>
      <View style={styles.rows}>
        <NavItem
          icon={NAV_ICONS.home}
          label="Home (selected)"
          testID="debug-nav-item-selected"
          selected
          debugOutlines
          onPress={() => {}}
        />
        <NavItem
          icon={NAV_ICONS.signOut}
          label="Sign out"
          testID="debug-nav-item-sign-out"
          tone="danger"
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
