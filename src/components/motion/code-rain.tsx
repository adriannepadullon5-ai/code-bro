import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { useScreenAmbientMotion } from './use-screen-ambient-motion';

/**
 * Six short glyphs only — deliberately capped so the effect stays cheap on
 * low-end Android. Positions are fixed (no random layout) to avoid jank.
 */
const DROPS = [
  { glyph: '<>', left: '7%', top: '4%', speed: 0.017, delay: 0.05 },
  { glyph: '{}', left: '24%', top: '22%', speed: 0.013, delay: 0.42 },
  { glyph: '//', left: '41%', top: '8%', speed: 0.02, delay: 0.2 },
  { glyph: '/>', left: '58%', top: '30%', speed: 0.015, delay: 0.6 },
  { glyph: '01', left: '75%', top: '12%', speed: 0.019, delay: 0.33 },
  { glyph: '&&', left: '90%', top: '26%', speed: 0.014, delay: 0.72 },
] as const;

const TRAVEL = 180;

function CodeDrop({
  glyph,
  left,
  top,
  speed,
  delay,
  color,
  fontFamily,
  tick,
  staticFallback,
}: {
  glyph: string;
  left: string;
  top: string;
  speed: number;
  delay: number;
  color: string;
  fontFamily: string;
  tick: { value: number };
  staticFallback: boolean;
}) {
  const style = useAnimatedStyle(() => {
    const progress = (tick.value * speed + delay) % 1;
    return { transform: [{ translateY: (progress - 0.1) * TRAVEL }] };
  });

  if (staticFallback) {
    return (
      <Text
        testID="code-rain-static"
        style={[styles.glyph, { left, top, color, fontFamily, opacity: 0.06 }]}>
        {glyph}
      </Text>
    );
  }

  return (
    <Animated.Text
      testID="code-rain-drop"
      style={[styles.glyph, style, { left, top, color, fontFamily, opacity: 0.07 }]}>
      {glyph}
    </Animated.Text>
  );
}

/** Faint cybersecurity-themed backdrop with a static fallback for reduce motion. */
export function CodeRain() {
  const { colors, fonts } = useTheme();
  const { active, staticFallback } = useScreenAmbientMotion();
  const tick = useSharedValue(0);
  const frame = useFrameCallback((info) => {
    tick.value += (info.timeSincePreviousFrame ?? 0) / 1000;
  }, false);

  useEffect(() => {
    frame.setActive(active);
  }, [active, frame]);

  return (
    <View testID="code-rain" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {DROPS.map((drop) => (
        <CodeDrop
          key={drop.glyph}
          glyph={drop.glyph}
          left={drop.left}
          top={drop.top}
          speed={drop.speed}
          delay={drop.delay}
          color={colors.brandPrimary}
          fontFamily={fonts.monoRegular}
          tick={tick}
          staticFallback={staticFallback}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  glyph: {
    position: 'absolute',
    fontSize: 18,
    fontWeight: '600',
  },
});
