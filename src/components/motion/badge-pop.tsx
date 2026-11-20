import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { useAmbientMotion } from './use-ambient-motion';

/** One-shot pop for an earned badge, with a soft pulsing ring. */
export function BadgePop({
  earned,
  children,
  testID,
}: {
  earned: boolean;
  children: ReactNode;
  testID?: string;
}) {
  const { colors } = useTheme();
  const { active, staticFallback } = useAmbientMotion();
  const scale = useSharedValue(1);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (!earned || !active || staticFallback) return;
    scale.value = withSpring(1, { damping: 10 }, () => {
      glow.value = withRepeat(withTiming(1, { duration: 900 }), 3, true);
    });
    return () => {
      cancelAnimation(scale);
      cancelAnimation(glow);
    };
  }, [earned, active, staticFallback, scale, glow]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value * 0.35 }));

  if (!earned || staticFallback) {
    return (
      <View testID={testID}>
        {children}
      </View>
    );
  }

  return (
    <View style={styles.wrap} testID={testID}>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.ring, glowStyle, { borderColor: colors.brandAccent }]}
      />
      <Animated.View style={animatedStyle}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignSelf: 'flex-start',
  },
  ring: {
    borderWidth: 2,
    borderRadius: 18,
    margin: -4,
  },
});
