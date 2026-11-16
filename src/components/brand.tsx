import { ShieldCheck } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './ui/text';

export function BrandMark({
  size = 28,
  variant = 'plain',
}: {
  size?: number;
  variant?: 'plain' | 'badge';
}) {
  const { colors } = useTheme();

  if (variant === 'badge') {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: colors.brandPrimary,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <ShieldCheck size={Math.round(size * 0.58)} color={colors.onPrimary} strokeWidth={2} />
      </View>
    );
  }

  return <ShieldCheck size={size} color={colors.brandPrimary} strokeWidth={2} />;
}

export function Wordmark({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Text
      variant="h1"
      style={{ fontSize: size, lineHeight: Math.round(size * 1.18), letterSpacing: -0.4 }}>
      Code
      <Text variant="h1" style={{ fontSize: size, color: colors.brandPrimary }}>
        Bro
      </Text>
    </Text>
  );
}

export type BrandBadgeProps = {
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export function BrandBadge({ size, style }: BrandBadgeProps) {
  const { colors, radii, sizes } = useTheme();
  const dimension = size ?? sizes.iconButton;

  return (
    <View
      style={[
        styles.badge,
        {
          width: dimension,
          height: dimension,
          borderRadius: radii.md,
          backgroundColor: colors.surface,
        },
        style,
      ]}>
      <ShieldCheck size={sizes.icon} color={colors.textPrimary} strokeWidth={1.8} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
