import { useIsFocused, useRouter } from 'expo-router';
import {
  BookOpen,
  ChevronRight,
  Flag,
  LayoutDashboard,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import { useCallback } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AdminHeader, AdminMetric, AdminPanel } from '@/components/admin';
import {
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Screen,
  Text,
} from '@/components/ui';
import { useAdminAuditLog, useAdminStats } from '@/hooks/use-admin';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';
import type { AdminAuditEntry } from '@/types';

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${months[date.getMonth()]} ${date.getDate()} · ${hours}:${minutes}`;
}

function actionLabel(action: string): string {
  return action
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export default function AdminDashboardScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const profile = useProfile();
  const stats = useAdminStats();
  const audit = useAdminAuditLog(6);
  const twoColumn = width >= 1000;

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/settings');
    return true;
  }, [router]);

  useHardwareBack(leave, isFocused);

  const refresh = () => {
    void stats.refetch();
    void audit.refetch();
  };

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title="Overview"
        breadcrumb={['Console']}
        subtitle={`Signed in as ${profile?.displayName ?? 'Administrator'}`}
        right={
          <IconButton
            icon={RefreshCw}
            label="Refresh admin data"
            onPress={refresh}
            variant="ghost"
          />
        }
      />

      <ScrollView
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
        ) : (
          <>
            <View style={styles.metrics}>
              <AdminMetric
                label="Learners"
                value={String(stats.data.totalUsers)}
                hint="Total accounts"
                tone="brand"
              />
              <AdminMetric
                label="Active 7d"
                value={String(stats.data.activeLearners)}
                hint="Recent activity"
                tone="success"
              />
              <AdminMetric
                label="Completion"
                value={`${stats.data.completionRatePct}%`}
                hint="Lesson progress"
              />
              <AdminMetric
                label="Pending"
                value={String(stats.data.pendingReviews)}
                hint="Open requests"
                tone="warning"
              />
            </View>

            <View style={[styles.panelGrid, twoColumn ? styles.panelGridWide : null]}>
              <AdminPanel title="Content library" subtitle="Published records">
                <View style={styles.countRow}>
                  <CountCell
                    icon={BookOpen}
                    value={stats.data.totalLessons}
                    label="Lessons"
                  />
                  <View style={[styles.countDivider, { backgroundColor: colors.border }]} />
                  <CountCell
                    icon={ListChecks}
                    value={stats.data.totalQuizzes}
                    label="Quizzes"
                  />
                  <View style={[styles.countDivider, { backgroundColor: colors.border }]} />
                  <CountCell
                    icon={Flag}
                    value={stats.data.totalChallenges}
                    label="Challenges"
                  />
                </View>
              </AdminPanel>

              <AdminPanel title="Operations" subtitle="Open a management area">
                <ShortcutRow
                  icon={LayoutDashboard}
                  title="Content library"
                  description="Modules, lessons, quizzes and more"
                  tone="brand"
                  onPress={() => router.push('/admin/content')}
                />
                <ShortcutRow
                  icon={Users}
                  title="Users"
                  description="Accounts and deletion requests"
                  tone="success"
                  onPress={() => router.push('/admin/users')}
                />
              </AdminPanel>
            </View>
          </>
        )}

        <AdminPanel
          title="Audit trail"
          subtitle="Most recent administrative actions"
          action={<Text variant="caption" color="textTertiary">LAST 6</Text>}>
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
          ) : (audit.data ?? []).length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No activity recorded"
              description="Content changes and request reviews will appear here."
            />
          ) : (
            (audit.data ?? []).map((entry: AdminAuditEntry, index: number) => (
              <View key={entry.id}>
                {index > 0 ? (
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                ) : null}
                <View style={styles.auditRow}>
                  <View style={styles.auditCopy}>
                    <Text variant="bodySmallMedium">{actionLabel(entry.action)}</Text>
                    <Text variant="caption" color="textSecondary" numberOfLines={1}>
                      {entry.entity} · {entry.entityId}
                    </Text>
                  </View>
                  <Text variant="caption" color="textTertiary">
                    {formatWhen(entry.timestamp)}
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

function CountCell({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof BookOpen;
  value: number;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.countCell}>
      <Icon size={16} color={colors.textSecondary} strokeWidth={1.8} />
      <Text variant="title">{value}</Text>
      <Text variant="label" color="textTertiary">
        {label}
      </Text>
    </View>
  );
}

function ShortcutRow({
  icon: Icon,
  title,
  description,
  tone,
  onPress,
}: {
  icon: typeof Users;
  title: string;
  description: string;
  tone: 'brand' | 'success';
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tint = tone === 'brand' ? colors.brandPrimary : colors.success;
  const soft = tone === 'brand' ? colors.brandPrimarySoft : colors.successSoft;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.shortcut,
        pressed ? { backgroundColor: colors.surfaceSecondary } : null,
      ]}>
      <View style={[styles.shortcutIcon, { backgroundColor: soft }]}>
        <Icon size={17} color={tint} strokeWidth={1.8} />
      </View>
      <View style={styles.shortcutCopy}>
        <Text variant="bodySmallMedium">{title}</Text>
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {description}
        </Text>
      </View>
      <ChevronRight size={17} color={colors.textTertiary} strokeWidth={1.8} />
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
  scrollContent: { paddingTop: 14, paddingBottom: 32, gap: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  panelGrid: { gap: 12 },
  panelGridWide: { flexDirection: 'row', alignItems: 'flex-start' },
  countRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  countCell: { flex: 1, alignItems: 'center', gap: 2 },
  countDivider: { width: StyleSheet.hairlineWidth, height: 32 },
  shortcut: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  shortcutIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutCopy: { flex: 1, gap: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  auditRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  auditCopy: { flex: 1, gap: 1 },
  footer: { marginTop: 2 },
});
