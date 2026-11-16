import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

export type ProgressBarProps = {
  /** Progress from 0 to 1. */
  value: number;
  height?: number;
  color?: string;
  trackColor?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function ProgressBar({
  value,
  height,
  color,
  trackColor,
  accessibilityLabel,
  style,
}: ProgressBarProps) {
  const { colors, sizes, radii } = useTheme();
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const percentage = Math.round(clamped * 100);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percentage }}
      style={[
        styles.track,
        {
          height: height ?? sizes.progressTrack,
          borderRadius: radii.sm,
          backgroundColor: trackColor ?? colors.border,
        },
        style,
      ]}>
      <View
        style={{
          width: `${percentage}%`,
          height: '100%',
          borderRadius: radii.sm,
          backgroundColor: color ?? colors.brandPrimary,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});
