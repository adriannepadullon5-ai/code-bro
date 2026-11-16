import { CircleAlert, type LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Button } from './button';
import { Text } from './text';

export type LoadingStateProps = {
  message?: string;
  style?: StyleProp<ViewStyle>;
};

export function LoadingState({ message = 'Loading…', style }: LoadingStateProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, style]}>
      <ActivityIndicator size="large" color={colors.brandPrimary} />
      <Text variant="bodySmall" color="textSecondary">
        {message}
      </Text>
    </View>
  );
}

export type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      {Icon ? (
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
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  description: {
    maxWidth: 300,
  },
  action: {
    marginTop: 8,
  },
});
