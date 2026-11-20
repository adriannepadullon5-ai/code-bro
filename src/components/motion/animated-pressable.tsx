/* eslint-disable react-hooks/immutability -- Reanimated shared values are intentionally mutable. */
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useAmbientMotion } from './use-ambient-motion';

/** Pressable with a small spring scale that is skipped under reduce motion. */
export function AnimatedPressable({
  onPressIn,
  onPressOut,
  ...props
}: ComponentProps<typeof Pressable>) {
  const { active, staticFallback } = useAmbientMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        {...props}
        onPressIn={(event) => {
          if (active && !staticFallback) scale.value = withSpring(0.97);
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          scale.value = withSpring(1);
          onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}
