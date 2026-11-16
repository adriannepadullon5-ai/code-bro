import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type StatTileProps = {
  value: string;
  label: string;
  icon?: LucideIcon;
  iconColor?: string;
  style?: StyleProp<ViewStyle>;
};

export function StatTile({ value, label, icon: Icon, iconColor, style }: StatTileProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View style={styles.valueRow}>
        <Text variant="mono">{value}</Text>
        {Icon ? (
          <Icon size={28} color={iconColor ?? colors.brandPrimary} strokeWidth={1.8} />
        ) : null}
      </View>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 6,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
