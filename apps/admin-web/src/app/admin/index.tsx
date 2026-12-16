import { useRouter } from 'expo-router';
import {
  BookOpen,
  ChevronRight,
  Flag,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AdminHeader, AdminMetric, AdminPanel } from '@admin/components/admin';
import {
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Screen,
  Text,
} from '@/components/ui';
import { useAdminAuditLog, useAdminStats } from '@admin/hooks/use-admin';
import { statGridColumns } from '@admin/lib/admin-layout';
import { relativeTime } from '@/lib/relative-time';
import { useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';
import type {
  AdminAuditEntry,
} from '@admin/types/admin';


function actionLabel(action: string): string {
  return action
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export default function AdminOverviewScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const profile = useProfile();
  const stats = useAdminStats();
  const audit = useAdminAuditLog(6);
  const columns = statGridColumns(width);
  const metricBasis = columns === 1 ? '100%' : 160;

  const refresh = () => {
    void stats.refetch();
    void audit.refetch();
  };

  const auditRows = audit.data ?? [];

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title="Overview"
        breadcrumb={['Console', 'Overview']}
        subtitle="Operational snapshot and review queues"
        right={
          <View style={styles.headerTools}>
            <Text variant="label" color="textTertiary" maxFontSizeMultiplier={2}>
              LAST 6
            </Text>
            <IconButton
              icon={RefreshCw}
              label="Refresh admin data"
              onPress={refresh}
              variant="ghost"
            />
          </View>
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        {stats.isPending ? (
          <LoadingState message="Loading console data…" />
        ) : stats.isError ? (
          <ErrorState
            title="Couldn't load the dashboard"
            description="Check your connection and try again."
            onRetry={() => {
              void stats.refetch();
            }}
          />
        ) : stats.data ? (
          <>
            <View style={styles.metrics}>
              <AdminMetric
                label="Accounts"
                value={String(stats.data.totalUsers)}
                hint="Managed accounts"
                tone="admin"
                style={{ flexBasis: metricBasis }}
              />
              <AdminMetric
                label="Content"
                value={String(
                  stats.data.totalLessons + stats.data.totalQuizzes + stats.data.totalChallenges,
                )}
                hint="Lessons, quizzes, challenges"
                tone="brand"
                style={{ flexBasis: metricBasis }}
              />
              <AdminMetric
                label="Active learners"
                value={String(stats.data.activeLearners)}
                hint={`${stats.data.completionRatePct}% lesson completion`}
                tone="success"
                style={{ flexBasis: metricBasis }}
              />
              <AdminMetric
                label="Open queue"
                value={String(stats.data.pendingReviews)}
                hint="Requests to review"
                tone="warning"
                style={{ flexBasis: metricBasis }}
              />
            </View>

            <View style={[styles.panelGrid, columns >= 2 ? styles.panelGridWide : null]}>
              <AdminPanel title="Content library" subtitle="Published records">
                <View style={styles.countRow}>
                  <CountCell icon={BookOpen} value={stats.data.totalLessons} label="Lessons" />
                  <View style={[styles.countDivider, { backgroundColor: colors.border }]} />
                  <CountCell icon={ListChecks} value={stats.data.totalQuizzes} label="Quizzes" />
                  <View style={[styles.countDivider, { backgroundColor: colors.border }]} />
                  <CountCell icon={Flag} value={stats.data.totalChallenges} label="Challenges" />
                </View>
              </AdminPanel>

              <AdminPanel title="Operations" subtitle="Open a management area">
                <ShortcutRow
                  icon={FolderOpen}
                  title="Content"
                  description="Modules, lessons, quizzes and more"
                  onPress={() => router.push('/admin/content')}
                />
                <ShortcutRow
                  icon={Users}
                  title="Learners"
                  description="Accounts and support requests"
                  onPress={() => router.push('/admin/learners')}
                />
                <ShortcutRow
                  icon={ScrollText}
                  title="Activity"
                  description="Administrative audit trail"
                  onPress={() => router.push('/admin/activity')}
                />
              </AdminPanel>
            </View>
          </>
        ) : (
          <EmptyState
            icon={LayoutDashboard}
            title="No snapshot available"
            description="Console metrics will appear once the library has data."
          />
        )}

        <AdminPanel
          title="Activity"
          subtitle="Most recent administrative actions"
          action={
            <Text variant="label" color="textTertiary" maxFontSizeMultiplier={2}>
              LAST 6
            </Text>
          }>
          {audit.isPending ? (
            <LoadingState message="Loading activity…" />
          ) : audit.isError ? (
            <ErrorState
              title="Couldn't load admin activity"
              description="Check your connection and try again."
              onRetry={() => {
                void audit.refetch();
              }}
            />
          ) : auditRows.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No activity recorded"
              description="Content changes and request reviews will appear here."
            />
          ) : (
            auditRows.map((entry: AdminAuditEntry, index: number) => (
              <View key={entry.id}>
                {index > 0 ? (
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                ) : null}
                <View style={styles.auditRow}>
                  <View style={styles.auditCopy}>
                    <Text variant="bodySmallMedium" maxFontSizeMultiplier={2}>
                      {actionLabel(entry.action)}
                    </Text>
                    <Text variant="caption" color="textSecondary" numberOfLines={1}>
                      {entry.adminId === profile?.id
                        ? (profile.displayName ?? 'You')
                        : entry.adminId.slice(0, 8)}{' '}
                      · {entry.entity} · {entry.entityId}
                    </Text>
                  </View>
                  <Text variant="caption" color="textTertiary" maxFontSizeMultiplier={2}>
                    {relativeTime(entry.timestamp)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </AdminPanel>

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Administrative actions are recorded in the audit log.
        </Text>
      </ScrollView>
    </Screen>
  );
}

function CountCell({ icon: Icon, value, label }: { icon: LucideIcon; value: number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.countCell}>
      <Icon size={18} color={colors.textSecondary} strokeWidth={2} />
      <Text variant="title" maxFontSizeMultiplier={2}>
        {value}
      </Text>
      <Text variant="label" color="textTertiary" maxFontSizeMultiplier={2}>
        {label}
      </Text>
    </View>
  );
}

function ShortcutRow({
  icon: Icon,
  title,
  description,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${title}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.shortcut,
        pressed ? { backgroundColor: colors.surfaceSecondary } : null,
      ]}>
      <View style={[styles.shortcutIcon, { backgroundColor: colors.adminAccent }]}>
        <Icon size={20} color={colors.onPrimary} strokeWidth={2} />
      </View>
      <View style={styles.shortcutCopy}>
        <Text variant="bodyMedium" maxFontSizeMultiplier={2}>
          {title}
        </Text>
        <Text variant="caption" color="textSecondary" numberOfLines={1} maxFontSizeMultiplier={2}>
          {description}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.textTertiary} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  headerTools: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scrollContent: { paddingTop: 14, paddingBottom: 32, gap: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  panelGrid: { gap: 12 },
  panelGridWide: { flexDirection: 'row', alignItems: 'flex-start' },
  panelGridWideChild: { flex: 1 },
  countRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  countCell: { flex: 1, alignItems: 'center', gap: 2 },
  countDivider: { width: StyleSheet.hairlineWidth, height: 32 },
  shortcut: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  shortcutIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutCopy: { flex: 1, minWidth: 0, gap: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  auditRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  auditCopy: { flex: 1, minWidth: 0, gap: 2 },
  footer: { marginTop: 2 },
});
