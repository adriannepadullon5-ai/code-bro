/* eslint-disable react-hooks/immutability -- Reanimated shared values are intentionally mutable. */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme';

import { useAmbientMotion } from './use-ambient-motion';

const PIECES = Array.from({ length: 8 }, (_, index) => ({
  key: index,
  angle: (index / 8) * Math.PI * 2,
  distance: 46 + (index % 3) * 12,
  size: 5 + (index % 2) * 3,
  tone: index % 3,
}));

function BurstPiece({
  angle,
  distance,
  size,
  color,
  progress,
  testID,
}: {
  angle: number;
  distance: number;
  size: number;
  color: string;
  progress: { value: number };
  testID: string;
}) {
  const style = useAnimatedStyle(() => {
    const value = progress.value;
    return {
      opacity: Math.max(0, 1 - value),
      transform: [
        { translateX: Math.cos(angle) * distance * value },
        { translateY: Math.sin(angle) * distance * value - value * 18 },
        { scale: 0.7 + value * 0.3 },
      ],
    };
  });

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.piece,
        style,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
      ]}
    />
  );
}

/**
 * Tiny eight-piece burst for level-ups and solved challenges. The frame
 * callback only runs while the screen is focused and the app is foregrounded;
 * reduce motion renders one static sparkle instead of any animation.
 */
export function Celebration({
  active = true,
  focused = true,
  testID = 'celebration',
}: {
  active?: boolean;
  focused?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const { active: ambientActive, staticFallback } = useAmbientMotion();
  const playing = active && focused && ambientActive && !staticFallback;
  const progress = useSharedValue(0);
  const frame = useFrameCallback((info) => {
    progress.value = Math.min(1, progress.value + (info.timeSincePreviousFrame ?? 0) / 750);
  }, false);

  useEffect(() => {
    if (playing) {
      progress.value = 0;
      frame.setActive(true);
    } else {
      frame.setActive(false);
      progress.value = 1;
    }
  }, [playing, frame, progress]);

  if (staticFallback) {
    return (
      <Text
        testID={`${testID}-static`}
        style={[styles.staticMark, { color: colors.brandAccent }]}
        accessibilityElementsHidden>
        ✦
      </Text>
    );
  }

  const tones = [colors.brandPrimary, colors.brandAccent, colors.success];

  return (
    <View testID={testID} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {PIECES.map((piece) => (
        <BurstPiece
          key={piece.key}
          angle={piece.angle}
          distance={piece.distance}
          size={piece.size}
          color={tones[piece.tone]}
          progress={progress}
          testID={`${testID}-piece-${piece.key}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    left: '50%',
    top: '50%',
  },
  staticMark: {
    fontSize: 22,
    textAlign: 'center',
  },
});
