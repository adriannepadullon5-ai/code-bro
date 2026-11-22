import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

export type CardProps = {
  children: ReactNode;
  onPress?: () => void;
  padded?: boolean;
  tone?: 'surface' | 'secondary' | 'brand';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Card({
  children,
  onPress,
  padded = true,
  tone = 'surface',
  accessibilityLabel,
  style,
  testID,
}: CardProps) {
  const { colors, radii } = useTheme();

  const background =
    tone === 'secondary' ? colors.surfaceSecondary : tone === 'brand' ? colors.brandPrimarySoft : colors.surface;

  const shadow =
    tone === 'surface'
      ? Platform.select({
          ios: {
            shadowColor: colors.shadow,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.7,
            shadowRadius: 12,
          },
          android: { elevation: 1 },
          default: {},
        })
      : null;

  const baseStyle = [
    styles.base,
    {
      backgroundColor: background,
      borderRadius: radii.xl,
      padding: padded ? 16 : 0,
    },
    shadow,
    style,
  ];

  if (!onPress) {
    return (
      <View
        accessible={accessibilityLabel ? true : undefined}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={baseStyle}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [baseStyle, pressed ? { opacity: 0.9 } : null]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
});
