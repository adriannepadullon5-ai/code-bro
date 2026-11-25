import type { LucideIcon } from 'lucide-react-native';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
  /** Compact secondary line, e.g. "2/4" solved problems. */
  count?: string;
  /** Overrides the spoken label when a count is present. */
  accessibilityLabel?: string;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Let a long row scroll instead of squeezing every segment. */
  scrollable?: boolean;
  /** Touch target height. Defaults to the shared 44px control height. */
  minHeight?: number;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testID,
  style,
  scrollable = false,
  minHeight = 44,
}: SegmentedControlProps<T>) {
  const { colors, radii } = useTheme();
  const groupTestID = testID ?? 'segmented-control';
  const optionTestID = (option: T) =>
    testID ? `${testID}-${option}` : `segmented-option-${option}`;

  const segments = options.map((option) => {
    const selected = option.value === value;
    const Icon = option.icon;
    return (
      <Pressable
        key={option.value}
        testID={optionTestID(option.value)}
        accessibilityRole="radio"
        accessibilityLabel={option.accessibilityLabel ?? option.label}
        accessibilityState={{ selected }}
        onPress={() => onChange(option.value)}
        style={[
          styles.option,
          {
            minHeight,
            borderRadius: radii.md,
            backgroundColor: selected ? colors.surface : 'transparent',
            borderColor: selected ? colors.brandPrimary : 'transparent',
            flex: scrollable ? undefined : 1,
            minWidth: scrollable && option.count ? 76 : undefined,
          },
        ]}>
        {Icon ? (
          <Icon
            size={16}
            color={selected ? colors.brandPrimary : colors.textSecondary}
            strokeWidth={1.8}
          />
        ) : null}
        <View style={styles.optionCopy}>
          <Text
            variant="captionMedium"
            numberOfLines={1}
            style={{ color: selected ? colors.textPrimary : colors.textSecondary }}>
            {option.label}
          </Text>
          {option.count ? (
            <Text
              variant="micro"
              numberOfLines={1}
              style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
              {option.count}
            </Text>
          ) : null}
        </View>
        {selected ? (
          <View
            testID={`segmented-indicator-${option.value}`}
            style={[styles.indicator, { backgroundColor: colors.brandPrimary }]}
          />
        ) : null}
      </Pressable>
    );
  });

  const containerStyle = [
    styles.container,
    { backgroundColor: colors.surfaceSecondary, borderRadius: radii.md },
    style,
  ];

  if (scrollable) {
    return (
      <ScrollView
        testID={groupTestID}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        contentContainerStyle={[styles.scrollContent, containerStyle]}>
        {segments}
      </ScrollView>
    );
  }

  return (
    <View
      testID={groupTestID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={containerStyle}>
      {segments}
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
  scrollContent: {
    flexGrow: 0,
  },
  option: {
    borderWidth: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  optionCopy: {
    alignItems: 'center',
    gap: 1,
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
