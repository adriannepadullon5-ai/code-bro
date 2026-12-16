import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme';

import { useKeyboardAwareInput } from './keyboard-screen';
import { Text } from './text';

/**
 * `outlineStyle: 'none'` is the CSS value that suppresses the browser's focus
 * ring. React Native's TS union omits it, but the web renderer forwards it
 * verbatim, so the cast keeps the runtime behaviour and the types honest.
 */
export const NO_OUTLINE: TextStyle = {
  outlineStyle: 'none' as unknown as TextStyle['outlineStyle'],
  outlineWidth: 0,
};

export type InputProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: LucideIcon;
  containerStyle?: StyleProp<ViewStyle>;
};

export function Input({
  label,
  error,
  hint,
  leftIcon: LeftIcon,
  containerStyle,
  secureTextEntry,
  editable,
  onFocus,
  onBlur,
  testID,
  ...rest
}: InputProps) {
  const { colors, radii, sizes, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const { ref: wrapperRef, onFocus: scrollOnFocus } = useKeyboardAwareInput<ViewInstance>();

  const isSecure = Boolean(secureTextEntry);
  const disabled = editable === false;
  const showFocusRing = focused && !disabled;
  const fieldTestID = testID ? `${testID}-field` : 'input-field';

  const borderColor = error
    ? colors.danger
    : disabled
      ? colors.border
      : focused
        ? colors.brandPrimary
        : colors.border;

  return (
    <View ref={wrapperRef} style={[styles.wrapper, containerStyle]}>
      {label ? (
        <Text variant="captionMedium" color="textSecondary" style={styles.label}>
          {label}
        </Text>
      ) : null}

      <View
        testID={fieldTestID}
        style={[
          styles.field,
          {
            height: sizes.input,
            borderRadius: radii.md,
            borderColor,
            backgroundColor: disabled ? colors.surfaceMuted : colors.backgroundElevated,
            opacity: disabled ? 0.7 : 1,
          },
        ]}>
        {showFocusRing ? (
          <View
            pointerEvents="none"
            testID={`${fieldTestID}-focus-ring`}
            style={[
              styles.focusRing,
              {
                borderColor: colors.shadow,
                borderRadius: radii.md,
              },
            ]}
          />
        ) : null}

        {LeftIcon ? (
          <LeftIcon size={18} color={colors.textSecondary} strokeWidth={1.8} />
        ) : null}

        <TextInput
          {...rest}
          testID={testID}
          editable={!disabled}
          secureTextEntry={isSecure ? hidden : false}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.brandPrimary}
          accessibilityLabel={rest.accessibilityLabel ?? label ?? rest.placeholder}
          onFocus={(event) => {
            setFocused(true);
            scrollOnFocus();
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[typography.body, styles.input, NO_OUTLINE, { color: colors.textPrimary }]}
        />

        {isSecure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((value) => !value)}
            hitSlop={10}>
            {hidden ? (
              <Eye size={18} color={colors.textSecondary} strokeWidth={1.8} />
            ) : (
              <EyeOff size={18} color={colors.textSecondary} strokeWidth={1.8} />
            )}
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text variant="caption" color="danger" style={styles.helper}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textSecondary" style={styles.helper}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: 6,
  },
  label: {
    marginLeft: 2,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  focusRing: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderWidth: 2,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    textAlignVertical: 'center',
  },
  helper: {
    marginLeft: 2,
  },
});
