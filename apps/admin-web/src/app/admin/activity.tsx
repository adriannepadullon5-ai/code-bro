import { RefreshCw, ScrollText } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AdminHeader, AdminMetric, AdminPanel } from '@admin/components/admin';
import {
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Screen,
  Tag,
  Text,
} from '@/components/ui';
import { useAdminAuditLog } from '@admin/hooks/use-admin';
import { statGridColumns } from '@admin/lib/admin-layout';
import { relativeTime } from '@/lib/relative-time';
import { useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';
import type {
  AdminAuditEntry,
} from '@admin/types/admin';


type FeedFilter = 'all' | 'content' | 'learners' | 'access';

const FILTERS: { value: FeedFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'content', label: 'Content' },
  { value: 'learners', label: 'Learners' },
  { value: 'access', label: 'Access' },
];

function groupFor(entry: AdminAuditEntry): Exclude<FeedFilter, 'all'> {
  const value = `${entry.entity} ${entry.action}`.toLowerCase();
  if (value.includes('user') || value.includes('deletion')) return 'learners';
  if (value.includes('admin') || value.includes('setting')) return 'access';
  return 'content';
}

function actionLabel(action: string): string {
  return action
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export default function AdminActivityScreen() {
  const { width } = useWindowDimensions();
  const { colors, scheme } = useTheme();
  const profile = useProfile();
  const [filter, setFilter] = useState<FeedFilter>('all');
  const audit = useAdminAuditLog(50);
  const columns = statGridColumns(width);
  const entries = useMemo(() => audit.data ?? [], [audit.data]);
  const counts = useMemo(
    () => ({
      content: entries.filter((item) => groupFor(item) === 'content').length,
      learners: entries.filter((item) => groupFor(item) === 'learners').length,
      access: entries.filter((item) => groupFor(item) === 'access').length,
    }),
    [entries],
  );
  const visible = filter === 'all' ? entries : entries.filter((item) => groupFor(item) === filter);

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title="Activity"
        breadcrumb={['Console', 'Activity']}
        subtitle="Administrative actions across the console"
        right={
          <IconButton
            icon={RefreshCw}
            label="Refresh activity"
            onPress={() => {
              void audit.refetch();
            }}
            variant="ghost"
          />
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.metrics}>
          <AdminMetric
            label="Events"
            value={String(entries.length)}
            hint="Loaded audit entries"
            tone="admin"
            style={{ flexBasis: columns === 1 ? '100%' : 160 }}
          />
          <AdminMetric
            label="Content"
            value={String(counts.content)}
            hint="Library changes"
            tone="brand"
            style={{ flexBasis: columns === 1 ? '100%' : 160 }}
          />
          <AdminMetric
            label="Learners"
            value={String(counts.learners)}
            hint="Account actions"
            tone="success"
            style={{ flexBasis: columns === 1 ? '100%' : 160 }}
          />
          <AdminMetric
            label="Access"
            value={String(counts.access)}
            hint="Settings and roles"
            tone="warning"
            style={{ flexBasis: columns === 1 ? '100%' : 160 }}
          />
        </View>

        <AdminPanel title="Audit feed" subtitle="Newest first" action={<Tag label="READ ONLY" />}>
          <View style={styles.filters}>
            {FILTERS.map((option) => {
              const selected = option.value === filter;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option.label}
                  onPress={() => setFilter(option.value)}
                  style={[
                    styles.filter,
                    {
                      backgroundColor: selected ? colors.adminAccent : colors.surfaceSecondary,
                    },
                  ]}>
                  <Text
                    variant="captionMedium"
                    maxFontSizeMultiplier={2}
                    style={[
                      styles.filterLabel,
                      {
                        color: selected
                          ? scheme === 'dark'
                            ? colors.background
                            : colors.onPrimary
                          : colors.textSecondary,
                      },
                    ]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {audit.isPending ? (
            <LoadingState message="Loading activity…" />
          ) : audit.isError ? (
            <ErrorState
              title="Couldn't load activity"
              description="Check your connection and try again."
              onRetry={() => {
                void audit.refetch();
              }}
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title="No matching activity"
              description="Administrative actions will appear here as they happen."
            />
          ) : (
            visible.map((entry, index) => {
              const actor =
                entry.adminId === profile?.id
                  ? (profile.displayName ?? 'You')
                  : entry.adminId.slice(0, 8);
              return (
                <View key={entry.id}>
                  {index > 0 ? (
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  ) : null}
                  <View style={styles.event}>
                    <View style={[styles.eventMark, { backgroundColor: colors.adminAccent }]} />
                    <View style={styles.eventCopy}>
                      <View style={styles.eventTitle}>
                        <Text variant="bodySmallMedium" maxFontSizeMultiplier={2}>
                          {actionLabel(entry.action)}
                        </Text>
                        <Tag label={groupFor(entry)} tone="neutral" />
                      </View>
                      <Text variant="caption" color="textSecondary" numberOfLines={1}>
                        {actor} · {entry.entity} · {entry.entityId}
                      </Text>
                    </View>
                    <Text variant="caption" color="textTertiary" maxFontSizeMultiplier={2}>
                      {relativeTime(entry.timestamp)}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </AdminPanel>

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Activity is read-only. Every action remains enforced by server-side admin checks.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  scrollContent: { paddingTop: 14, paddingBottom: 32, gap: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  filters: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  filter: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 22,
  },
  filterLabel: {
    minHeight: 24,
    lineHeight: 20,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  event: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  eventMark: {
    width: 4,
    height: 32,
    flexShrink: 0,
    borderRadius: 2,
  },
  eventCopy: { flex: 1, minWidth: 0, gap: 3 },
  eventTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footer: { marginTop: 2 },
});
