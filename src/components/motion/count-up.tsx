import { useEffect, useRef, useState } from 'react';

import { Text, type TextProps } from '@/components/ui';

import { useAmbientMotion } from './use-ambient-motion';

export type CountUpNumberProps = {
  value: number;
  duration?: number;
  format?: (value: number) => string;
} & Pick<TextProps, 'variant' | 'style' | 'testID'>;

/**
 * Short numeric tween for XP values. Text interpolation is not a UI-thread
 * animatable property, so this runs a bounded (~30 frames) JS tween; all
 * transform/opacity animations in the app stay on the UI thread. Reduce motion
 * or an unfocused screen jumps straight to the final value.
 */
export function CountUpNumber({
  value,
  duration = 450,
  format = (entry) => entry.toLocaleString('en-US'),
  variant = 'mono',
  style,
  testID,
}: CountUpNumberProps) {
  const { active, reduceMotion } = useAmbientMotion();
  const [display, setDisplay] = useState(reduceMotion ? value : 0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (reduceMotion || !active) {
      // Jump to the final value instead of animating when motion is off.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplay(value);
      fromRef.current = value;
      return;
    }

    const from = fromRef.current;
    const startedAt = performance.now();
    let frame = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        fromRef.current = value;
      }
    };

    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      fromRef.current = display;
    };
    // `display` is intentionally read only when the animation is interrupted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration, reduceMotion, active]);

  return (
    <Text variant={variant} style={style} testID={testID}>
      {format(display)}
    </Text>
  );
}
