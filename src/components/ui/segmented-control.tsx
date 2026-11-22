import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testID,
  style,
}: SegmentedControlProps<T>) {
  const { colors, radii } = useTheme();
  const groupTestID = testID ?? 'segmented-control';
  const optionTestID = (option: T) =>
    testID ? `${testID}-${option}` : `segmented-option-${option}`;

  return (
    <View
      testID={groupTestID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        { backgroundColor: colors.surfaceSecondary, borderRadius: radii.md },
        style,
      ]}>
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <Pressable
            key={option.value}
            testID={optionTestID(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              {
                borderRadius: radii.md,
                backgroundColor: selected ? colors.surface : 'transparent',
              },
            ]}>
            {Icon ? (
              <Icon
                size={16}
                color={selected ? colors.brandPrimary : colors.textSecondary}
                strokeWidth={1.8}
              />
            ) : null}
            <Text
              variant="captionMedium"
              numberOfLines={1}
              style={{ color: selected ? colors.textPrimary : colors.textSecondary }}>
              {option.label}
            </Text>
            {selected ? (
              <View
                testID={`segmented-indicator-${option.value}`}
                style={[styles.indicator, { backgroundColor: colors.brandPrimary }]}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // No vertical padding or gap: each segment is a full-height pill, so the
  // selected background never leaves a strip of the container uncovered.
  container: {
    flexDirection: 'row',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
  option: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  // Shape reinforces selection without relying on colour alone.
  indicator: {
    position: 'absolute',
    bottom: 6,
    width: 24,
    height: 2,
    borderRadius: 1,
  },
});
