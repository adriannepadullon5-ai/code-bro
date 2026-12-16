import { Plus, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputInstance,
} from 'react-native';

import { Button, NO_OUTLINE, Text, useKeyboardAwareInput } from '@/components/ui';
import { useTheme } from '@/theme';

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="subtitle">{title}</Text>
        {description ? (
          <Text variant="caption" color="textSecondary">
            {description}
          </Text>
        ) : null}
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

export function TextArea({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  error,
  minHeight = 110,
  monospace = false,
  autoCapitalize = 'sentences',
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  minHeight?: number;
  monospace?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  const { colors, radii, typography } = useTheme();
  const { ref: inputRef, onFocus: scrollOnFocus } = useKeyboardAwareInput<TextInputInstance>();

  return (
    <View style={styles.field}>
      <Text variant="captionMedium" color="textSecondary" style={styles.label}>
        {label}
      </Text>
      <TextInput
        ref={inputRef}
        onFocus={scrollOnFocus}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.brandPrimary}
        accessibilityLabel={label}
        multiline
        textAlignVertical="top"
        autoCapitalize={autoCapitalize}
        style={[
          typography.body,
          NO_OUTLINE,
          {
            minHeight,
            borderWidth: 1,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: radii.md,
            backgroundColor: colors.surface,
            color: colors.textPrimary,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontFamily: monospace ? 'monospace' : typography.body.fontFamily,
          },
        ]}
      />
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textSecondary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export type PickerOption<T extends string> = { value: T; label: string };

export function Picker<T extends string>({
  label,
  value,
  options,
  onChange,
  error,
  hint,
}: {
  label: string;
  value: T | null;
  options: PickerOption<T>[];
  onChange: (value: T) => void;
  error?: string;
  hint?: string;
}) {
  const { colors, radii } = useTheme();

  return (
    <View style={styles.field}>
      <Text
        variant="captionMedium"
        color="textSecondary"
        style={styles.label}
        accessibilityLabel={label}>
        {label}
      </Text>
      <View style={styles.chips}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.value)}
              style={[
                styles.chip,
                {
                  borderRadius: radii.pill,
                  backgroundColor: selected ? colors.brandPrimarySoft : colors.surfaceSecondary,
                  borderColor: selected ? colors.brandPrimary : colors.border,
                },
              ]}>
              <Text
                variant="captionMedium"
                numberOfLines={1}
                style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textSecondary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function NumberField({
  label,
  value,
  onChangeText,
  error,
  hint,
  placeholder,
  keyboardType = 'number-pad',
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
}) {
  const { colors, radii, sizes, typography } = useTheme();
  const { ref: inputRef, onFocus: scrollOnFocus } = useKeyboardAwareInput<TextInputInstance>();

  return (
    <View style={styles.field}>
      <Text variant="captionMedium" color="textSecondary" style={styles.label}>
        {label}
      </Text>
      <TextInput
        ref={inputRef}
        onFocus={scrollOnFocus}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.brandPrimary}
        accessibilityLabel={label}
        keyboardType={keyboardType}
        style={[
          typography.body,
          NO_OUTLINE,
          {
            height: sizes.input,
            borderWidth: 1,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: radii.md,
            backgroundColor: colors.surface,
            color: colors.textPrimary,
            paddingHorizontal: 14,
          },
        ]}
      />
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textSecondary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function SwitchField({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.switchRow}>
      <View style={styles.switchCopy}>
        <Text variant="bodyMedium">{label}</Text>
        <Text variant="caption" color="textSecondary">
          {description}
        </Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.borderStrong, true: colors.brandPrimary }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.borderStrong}
      />
    </View>
  );
}

/**
 * Repeatable text list used for hints, accepted flags, options and log lines.
 * Empty rows are ignored on save.
 */
export function ListField({
  label,
  values,
  onChange,
  placeholder,
  addLabel,
  error,
  hint,
  monospace = false,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  addLabel: string;
  error?: string;
  hint?: string;
  monospace?: boolean;
}) {
  const { colors } = useTheme();

  const update = (index: number, value: string) => {
    onChange(values.map((entry, position) => (position === index ? value : entry)));
  };

  return (
    <View style={styles.field}>
      <Text variant="captionMedium" color="textSecondary" style={styles.label}>
        {label}
      </Text>
      <View style={styles.listRows}>
        {values.map((entry, index) => (
          <ListFieldRow
            key={index}
            label={label}
            index={index}
            value={entry}
            onChangeText={(value) => update(index, value)}
            onRemove={() => onChange(values.filter((_, position) => position !== index))}
            placeholder={placeholder}
            monospace={monospace}
          />
        ))}
      </View>
      <Button
        title={addLabel}
        variant="outline"
        size="md"
        fullWidth={false}
        icon={<Plus size={16} color={colors.textPrimary} strokeWidth={2} />}
        iconPosition="left"
        onPress={() => onChange([...values, ''])}
      />
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textSecondary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function ListFieldRow({
  label,
  index,
  value,
  onChangeText,
  onRemove,
  placeholder,
  monospace,
}: {
  label: string;
  index: number;
  value: string;
  onChangeText: (value: string) => void;
  onRemove: () => void;
  placeholder?: string;
  monospace: boolean;
}) {
  const { colors, radii, sizes, typography } = useTheme();
  const { ref: inputRef, onFocus: scrollOnFocus } = useKeyboardAwareInput<TextInputInstance>();

  return (
    <View style={styles.listRow}>
      <TextInput
        ref={inputRef}
        onFocus={scrollOnFocus}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.brandPrimary}
        accessibilityLabel={`${label} ${index + 1}`}
        autoCapitalize="none"
        style={[
          typography.body,
          styles.listInput,
          NO_OUTLINE,
          {
            height: sizes.input,
            borderColor: colors.border,
            borderRadius: radii.md,
            backgroundColor: colors.surface,
            color: colors.textPrimary,
            fontFamily: monospace ? 'monospace' : typography.body.fontFamily,
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label} ${index + 1}`}
        onPress={onRemove}
        hitSlop={8}
        style={[styles.removeButton, { borderColor: colors.border, borderRadius: radii.md }]}>
        <X size={18} color={colors.textSecondary} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  sectionHead: { gap: 2 },
  sectionBody: { gap: 14 },
  field: { gap: 6 },
  label: { marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  switchCopy: { flex: 1, gap: 2 },
  listRows: { gap: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  listInput: { flex: 1, borderWidth: 1, paddingHorizontal: 12 },
  removeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
