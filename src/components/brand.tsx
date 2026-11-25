import { ShieldCheck } from 'lucide-react-native';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Circle, Path, Svg } from 'react-native-svg';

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

export function Wordmark({ size = 28, testID }: { size?: number; testID?: string }) {
  const { colors } = useTheme();
  return (
    <Text
      testID={testID}
      variant="h1"
      numberOfLines={0}
      allowFontScaling
      maxFontSizeMultiplier={1.3}
      style={{
        fontSize: size,
        lineHeight: Math.round(size * 1.25),
        letterSpacing: -0.4,
        width: '100%',
        maxWidth: '100%',
        textAlign: 'center',
      }}>
      Code
      <Text
        variant="h1"
        numberOfLines={0}
        allowFontScaling
        maxFontSizeMultiplier={1.3}
        style={{ fontSize: size, color: colors.brandPrimary, maxWidth: '100%' }}>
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

/**
 * Original CodeBro mark: a shield containing angle brackets and a slash, with
 * a single accent dot. The geometry is shared with assets/brand/*.svg.
 *
 * react-native-svg forwards `accessible` straight to the DOM on web, where
 * React rejects a boolean value for that non-boolean attribute, so the native
 * accessibility flag is applied only off web. accessibilityRole/Label remain.
 */
export function CodeBroMark({
  size = 40,
  label,
  shieldColor,
  glyphColor,
  dotColor,
}: {
  size?: number;
  label?: string;
  shieldColor?: string;
  glyphColor?: string;
  dotColor?: string;
}) {
  const { colors } = useTheme();

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      accessible={Platform.OS === 'web' ? undefined : label ? true : undefined}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}>
      <Path
        d="M50 21.5 C50 21.5 75.2 29.2 75.2 45.9 C75.2 61.2 64.5 72 50 78.1
           C35.5 72 24.8 61.2 24.8 45.9 C24.8 29.2 50 21.5 50 21.5 Z"
        fill={shieldColor ?? colors.brandPrimary}
      />
      <Path
        d="M45.9 40 L38.1 48.4 L45.9 57.2 M54.1 40 L61.9 48.4 L54.1 57.2 M53.5 38.6 L46.5 58.1"
        fill="none"
        stroke={glyphColor ?? colors.surface}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={50} cy={32.8} r={1.8} fill={dotColor ?? colors.brandAccent} />
    </Svg>
  );
}

/**
 * Bro: an original, simple geometric mascot — a rounded shield buddy with dot
 * eyes, a smile and a waving code bracket. Not based on any existing character.
 */
export function BroMascot({
  size = 96,
  label = 'Bro the CodeBro mascot',
}: {
  size?: number;
  label?: string;
}) {
  const { colors } = useTheme();

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      accessible={Platform.OS === 'web' ? undefined : label ? true : undefined}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}>
      <Path
        d="M50 12 C68 18 82 28 82 46 C82 66 68 80 50 88 C32 80 18 66 18 46 C18 28 32 18 50 12 Z"
        fill={colors.brandPrimarySoft}
        stroke={colors.brandPrimary}
        strokeWidth={3}
      />
      <Circle cx={40} cy={45} r={3.8} fill={colors.textPrimary} />
      <Circle cx={60} cy={45} r={3.8} fill={colors.textPrimary} />
      <Path
        d="M41 60 Q50 69 59 60"
        fill="none"
        stroke={colors.textPrimary}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path
        d="M78 32 L88 22 M82 22 L88 22 L88 28 M41 74 L37 78 L41 82 M59 74 L63 78 L59 82"
        fill="none"
        stroke={colors.brandAccent}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
