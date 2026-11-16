import {
  Text as RNText,
  type StyleProp,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native';

import type { Palette, TypographyVariant } from '@/theme';
import { useTheme } from '@/theme';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: Exclude<keyof Palette, 'code'>;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
};

export function Text({
  variant = 'body',
  color = 'textPrimary',
  align,
  style,
  ...rest
}: TextProps) {
  const { typography, colors } = useTheme();

  return (
    <RNText
      {...rest}
      style={[
        typography[variant],
        { color: colors[color] },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
