import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AnimatedPressable } from '@/components/motion/animated-pressable';
import { useSettingsStore } from '@/store/settings-store';
import { useTheme } from '@/theme';

import { Text } from './text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'lg' | 'md' | 'sm';

export type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  iconPosition = 'right',
  loading = false,
  disabled = false,
  fullWidth = true,
  accessibilityHint,
  style,
  testID,
}: ButtonProps) {
  const { colors, radii, sizes } = useTheme();
  const isDisabled = disabled || loading;

  const palette = {
    primary: { background: colors.actionPrimary, hover: colors.actionPrimaryHover, pressed: colors.actionPrimaryPressed, border: colors.actionPrimary, label: colors.onPrimary },
    secondary: { background: 'transparent', hover: colors.backgroundElevated, pressed: colors.border, border: colors.border, label: colors.textPrimary },
    outline: { background: 'transparent', hover: colors.surfaceSecondary, pressed: colors.surfaceSecondary, border: colors.borderStrong, label: colors.textPrimary },
    ghost: { background: 'transparent', hover: colors.surfaceSecondary, pressed: colors.surfaceSecondary, border: 'transparent', label: colors.brandPrimary },
    danger: { background: colors.danger, hover: colors.danger, pressed: colors.danger, border: colors.danger, label: colors.onPrimary },
  }[variant];

  const height = size === 'lg' ? sizes.button : size === 'md' ? sizes.buttonSmall + 4 : 36;
  const textVariant = size === 'sm' ? 'bodySmallMedium' : 'button';

  const handlePress = () => {
    if (useSettingsStore.getState().hapticsEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress?.();
  };

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={handlePress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.base,
        {
          height,
          borderRadius: radii.md,
          backgroundColor: pressed && !isDisabled
            ? palette.pressed
            : hovered && !isDisabled
              ? palette.hover
              : palette.background,
          borderColor: palette.border,
          opacity: disabled ? 0.45 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          paddingHorizontal: fullWidth ? 16 : 20,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={palette.label} />
      ) : (
        <View style={[styles.content, { flexDirection: iconPosition === 'left' ? 'row-reverse' : 'row' }]}>
          <Text variant={textVariant} style={{ color: palette.label }} numberOfLines={1}>
            {title}
          </Text>
          {icon}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
});
