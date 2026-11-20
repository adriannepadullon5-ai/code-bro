import { useEffect, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { useAmbientMotion } from './use-ambient-motion';

/**
 * Wraps quiz feedback: correct answers get a soft glow, wrong answers a short
 * shake. The existing icon and "Correct"/"Not quite" text remain the primary,
 * accessible feedback — motion is only an extra cue.
 */
export function AnimatedFeedback({
  correct,
  children,
  style,
  testID,
}: {
  correct: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors } = useTheme();
  const { active, staticFallback } = useAmbientMotion();
  const shake = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (!active || staticFallback) return;
    if (correct) {
      glow.value = withRepeat(withTiming(1, { duration: 650 }), 2, true);
    } else {
      shake.value = withSequence(
        withTiming(-6, { duration: 60 }),
        withTiming(6, { duration: 60 }),
        withTiming(-4, { duration: 60 }),
        withTiming(4, { duration: 60 }),
        withTiming(0, { duration: 60 }),
      );
    }
    return () => {
      cancelAnimation(shake);
      cancelAnimation(glow);
    };
  }, [correct, active, staticFallback, shake, glow]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.5,
  }));

  return (
    <Animated.View testID={testID} style={[styles.wrap, style, animatedStyle]}>
      {children}
      {correct && !staticFallback ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.glow, glowStyle, { borderColor: colors.success }]}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  glow: {
    borderWidth: 2,
    borderRadius: 14,
  },
});
