import { CircleAlert, type LucideIcon } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { BroMascot } from '@/components/brand';
import { useAmbientMotion } from '@/components/motion/use-ambient-motion';
import { useTheme } from '@/theme';

import { Button } from './button';
import { Text } from './text';

/**
 * One gentle opacity pulse shared by the whole skeleton group. This is a
 * single UI-thread animation (not one per bar), pauses when the app leaves the
 * foreground and becomes a static shape under reduce motion. The fixed bar
 * sizes keep the loading-to-content swap from shifting the layout.
 */
function SkeletonGroup({
  children,
  testID,
}: {
  children: ReactNode;
  testID: string;
}) {
  const { active, staticFallback } = useAmbientMotion();
  const opacity = useSharedValue(staticFallback ? 0.6 : 0.45);

  useEffect(() => {
    if (!active || staticFallback) {
      cancelAnimation(opacity);
      opacity.value = 0.6;
      return;
    }
    opacity.value = withRepeat(withTiming(0.9, { duration: 900 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [active, staticFallback, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      testID={staticFallback ? `${testID}-static` : testID}
      pointerEvents="none"
      style={[styles.skeletonGroup, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

export type LoadingStateProps = {
  message?: string;
  style?: StyleProp<ViewStyle>;
};

export function LoadingState({ message = 'Loading…', style }: LoadingStateProps) {
  const { colors, radii } = useTheme();

  return (
    <View
      style={[styles.container, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}>
      <SkeletonGroup testID="loading-skeleton">
        <View style={[styles.bar, { width: '78%', backgroundColor: colors.surfaceSecondary, borderRadius: radii.sm }]} />
        <View style={[styles.bar, { width: '94%', backgroundColor: colors.surfaceSecondary, borderRadius: radii.sm }]} />
        <View style={[styles.bar, { width: '62%', backgroundColor: colors.surfaceSecondary, borderRadius: radii.sm }]} />
        <View style={[styles.block, { backgroundColor: colors.surfaceSecondary, borderRadius: radii.lg }]} />
      </SkeletonGroup>
      <Text variant="bodySmall" color="textSecondary">
        {message}
      </Text>
    </View>
  );
}

export type EmptyStateProps = {
  icon?: LucideIcon;
  /**
   * Friendly line from Bro. When set, the original mascot replaces the generic
   * icon circle so empty states keep a consistent, welcoming voice.
   */
  mascotLine?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function EmptyState({
  icon: Icon,
  mascotLine,
  title,
  description,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      {mascotLine ? (
        <View testID="empty-state-mascot" style={styles.mascotWrap}>
          <BroMascot size={64} label="Bro the CodeBro mascot" />
          <Text variant="caption" color="textSecondary" align="center">
            {`Bro says: ${mascotLine}`}
          </Text>
        </View>
      ) : Icon ? (
        <View style={[styles.iconCircle, { backgroundColor: colors.surfaceSecondary }]}>
          <Icon size={28} color={colors.textSecondary} strokeWidth={1.6} />
        </View>
      ) : null}
      <Text variant="title" align="center">
        {title}
      </Text>
      {description ? (
        <Text variant="bodySmall" color="textSecondary" align="center" style={styles.description}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} variant="outline" fullWidth={false} style={styles.action} />
      ) : null}
    </View>
  );
}

export type ErrorStateProps = {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function ErrorState({
  title = 'Something went wrong',
  description = 'Please check your connection and try again.',
  retryLabel = 'Try again',
  onRetry,
  style,
}: ErrorStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View style={[styles.iconCircle, { backgroundColor: colors.dangerSoft }]}>
        <CircleAlert size={28} color={colors.danger} strokeWidth={1.6} />
      </View>
      <Text variant="title" align="center">
        {title}
      </Text>
      <Text variant="bodySmall" color="textSecondary" align="center" style={styles.description}>
        {description}
      </Text>
      {onRetry ? (
        <Button title={retryLabel} onPress={onRetry} variant="primary" fullWidth={false} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  skeletonGroup: {
    width: '100%',
    maxWidth: 360,
    gap: 10,
    marginBottom: 6,
  },
  bar: {
    height: 14,
  },
  block: {
    height: 72,
    marginTop: 6,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  mascotWrap: {
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
    maxWidth: 280,
  },
  description: {
    maxWidth: 300,
  },
  action: {
    marginTop: 8,
  },
});
