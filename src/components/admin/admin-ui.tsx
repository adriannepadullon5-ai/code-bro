import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/theme';

export type AdminHeaderProps = {
  title: string;
  breadcrumb: string[];
  subtitle?: string;
  right?: ReactNode;
};

/** Console page masthead: a quiet breadcrumb, a dense title and page actions. */
export function AdminHeader({ title, breadcrumb, subtitle, right }: AdminHeaderProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <Text variant="label" color="textTertiary" accessibilityLabel={`Breadcrumb: ${breadcrumb.join(' / ')}`}>
          {breadcrumb.join('  /  ')}
        </Text>
        <Text variant="h2" testID="admin-page-title">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodySmall" color="textSecondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.headerActions}>{right}</View> : null}
      <View style={[styles.headerRule, { backgroundColor: colors.border }]} />
    </View>
  );
}

export type AdminPanelProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** Bordered content region with a compact toolbar-style heading. */
export function AdminPanel({ title, subtitle, action, children, style }: AdminPanelProps) {
  const { colors, radii } = useTheme();

  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
        },
        style,
      ]}>
      <View style={[styles.panelHead, { borderBottomColor: colors.border }]}>
        <View style={styles.panelCopy}>
          <Text variant="subtitle">{title}</Text>
          {subtitle ? (
            <Text variant="caption" color="textSecondary">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

export type AdminMetricTone = 'brand' | 'success' | 'warning' | 'neutral';

export type AdminMetricProps = {
  label: string;
  value: string;
  hint?: string;
  tone?: AdminMetricTone;
  style?: StyleProp<ViewStyle>;
};

/** Compact numeric tile. No gamification language or oversized card padding. */
export function AdminMetric({ label, value, hint, tone = 'neutral', style }: AdminMetricProps) {
  const { colors, radii } = useTheme();
  const toneColor = {
    brand: colors.brandPrimary,
    success: colors.success,
    warning: colors.warning,
    neutral: colors.textPrimary,
  }[tone];

  return (
    <View
      style={[
        styles.metric,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
        },
        style,
      ]}>
      <Text variant="label" color="textSecondary" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="h2" style={{ color: toneColor }} testID={`admin-metric-${label}`}>
        {value}
      </Text>
      {hint ? (
        <Text variant="caption" color="textTertiary" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6, marginBottom: 2 },
  headerCopy: { gap: 2 },
  headerActions: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRule: { height: StyleSheet.hairlineWidth, marginTop: 8 },
  panel: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  panelHead: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  panelCopy: { flexShrink: 1, gap: 1 },
  metric: {
    minWidth: 160,
    flexGrow: 1,
    flexBasis: 160,
    gap: 2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
