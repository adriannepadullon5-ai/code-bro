import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

export function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  style,
  accessibilityLabel,
  testID,
}: CheckboxProps) {
  const { colors, radii } = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      hitSlop={6}
      style={({ pressed }) => [styles.row, { opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }, style]}>
      <View
        style={[
          styles.box,
          {
            borderRadius: radii.xs - 2,
            borderColor: checked ? colors.brandPrimary : colors.borderStrong,
            backgroundColor: checked ? colors.brandPrimary : colors.surface,
          },
        ]}>
        {checked ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}
      </View>
      {typeof label === 'string' ? (
        <Text variant="bodySmall" style={styles.label}>
          {label}
        </Text>
      ) : (
        <View style={styles.label}>{label}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  box: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  label: {
    flex: 1,
  },
});
