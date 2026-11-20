import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { useAmbientMotion } from './use-ambient-motion';

export type AnimatedProgressProps = {
  /** Progress from 0 to 1. */
  value: number;
  accessibilityLabel?: string;
  color?: string;
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
};

/** Progress bar whose fill animates on the UI thread and honors reduce motion. */
export function AnimatedProgress({
  value,
  accessibilityLabel,
  color,
  trackColor,
  style,
}: AnimatedProgressProps) {
  const { colors, radii, sizes } = useTheme();
  const { reduceMotion } = useAmbientMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const target = Math.round(Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)) * 100);
  const fillWidth = useSharedValue(0);

  useEffect(() => {
    const next = (trackWidth * target) / 100;
    if (reduceMotion) {
      fillWidth.value = next;
    } else {
      fillWidth.value = withTiming(next, { duration: 320 });
    }
  }, [trackWidth, target, reduceMotion, fillWidth]);

  const fillStyle = useAnimatedStyle(() => ({ width: fillWidth.value }));

  const onLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: target }}
      onLayout={onLayout}
      style={[
        styles.track,
        {
          height: sizes.progressTrack,
          borderRadius: radii.sm,
          backgroundColor: trackColor ?? colors.border,
        },
        style,
      ]}>
      <Animated.View
        style={[
          styles.fill,
          fillStyle,
          {
            borderRadius: radii.sm,
            backgroundColor: color ?? colors.brandPrimary,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
