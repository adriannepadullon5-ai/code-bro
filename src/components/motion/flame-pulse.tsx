import { useEffect, type ReactNode } from 'react';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useAmbientMotion } from './use-ambient-motion';

/** Gentle, optional pulse for the streak flame. Static under reduce motion. */
export function FlamePulse({ children, testID }: { children: ReactNode; testID?: string }) {
  const { active } = useAmbientMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!active) {
      cancelAnimation(scale);
      scale.value = 1;
      return;
    }
    scale.value = withRepeat(withTiming(1.08, { duration: 900 }), -1, true);
    return () => cancelAnimation(scale);
  }, [active, scale]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View testID={testID} style={animatedStyle}>
      {children}
    </Animated.View>
  );
}
