import * as Haptics from 'expo-haptics';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useSettingsStore } from '@/store/settings-store';
import { useTheme } from '@/theme';

export type IconButtonProps = {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  variant?: 'surface' | 'ghost' | 'brand';
  size?: number;
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function IconButton({
  icon: Icon,
  label,
  onPress,
  variant = 'surface',
  size,
  iconSize,
  disabled = false,
  style,
  testID,
}: IconButtonProps) {
  const { colors, radii, sizes } = useTheme();
  const buttonSize = size ?? sizes.iconButton;
  const glyphSize = iconSize ?? sizes.icon;

  const background =
    variant === 'brand' ? colors.brandPrimary : variant === 'surface' ? colors.surface : 'transparent';
  const foreground = variant === 'brand' ? colors.onPrimary : colors.textPrimary;

  const handlePress = () => {
    if (useSettingsStore.getState().hapticsEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress?.();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled || !onPress}
      onPress={handlePress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.base,
        {
          width: buttonSize,
          height: buttonSize,
          borderRadius: radii.md,
          backgroundColor: background,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
        style,
      ]}>
      <View pointerEvents="none">
        <Icon size={glyphSize} color={foreground} strokeWidth={1.8} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
