import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './ui/text';

/**
 * Visible marker for the offline demo backend. Rendered in the screen header so
 * testers can always tell a demo build from a Supabase build.
 */
export function DemoModeBadge() {
  const { colors, radii } = useTheme();

  return (
    <View
      accessibilityLabel="Demo mode"
      style={[styles.badge, { backgroundColor: colors.warningSoft, borderRadius: radii.xs }]}>
      <Text variant="label" style={{ color: colors.warning }} numberOfLines={1}>
        Demo mode
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'center',
  },
});
