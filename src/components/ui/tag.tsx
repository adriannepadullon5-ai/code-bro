import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type TagTone = 'neutral' | 'brand' | 'accent' | 'success' | 'warning' | 'danger';

export type TagProps = {
  label: string;
  tone?: TagTone;
  style?: StyleProp<ViewStyle>;
};

export function Tag({ label, tone = 'accent', style }: TagProps) {
  const { colors, radii } = useTheme();

  const palette = {
    neutral: { background: colors.surfaceSecondary, text: colors.textSecondary },
    brand: { background: colors.brandPrimarySoft, text: colors.brandPrimary },
    accent: { background: colors.surfaceSecondary, text: colors.brandAccent },
    success: { background: colors.successSoft, text: colors.success },
    warning: { background: colors.warningSoft, text: colors.warning },
    danger: { background: colors.dangerSoft, text: colors.danger },
  }[tone];

  return (
    <View style={[styles.base, { backgroundColor: palette.background, borderRadius: radii.xs }, style]}>
      <Text variant="label" style={{ color: palette.text }} numberOfLines={1}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
