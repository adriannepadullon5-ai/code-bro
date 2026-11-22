import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type AvatarProps = {
  initials: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Avatar({ initials, size, style, accessibilityLabel }: AvatarProps) {
  const { colors, sizes } = useTheme();
  const dimension = size ?? sizes.avatar;

  return (
    <View
      accessible={accessibilityLabel ? true : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.base,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: colors.surfaceSecondary,
        },
        style,
      ]}>
      <Text
        variant="bodyMedium"
        style={{
          color: colors.brandAccent,
          fontSize: Math.round(dimension * 0.32),
          lineHeight: Math.round(dimension * 0.4),
        }}>
        {initials.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
