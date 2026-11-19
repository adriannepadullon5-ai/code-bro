import { useIsFocused, useRouter } from 'expo-router';
import {
  Activity,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  Flag,
  LayoutDashboard,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Screen,
  ScreenHeader,
  StatTile,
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
  const { colors } = useTheme();
  const profile = useProfile();
  const stats = useAdminStats();
  const audit = useAdminAuditLog(6);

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
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Admin"
        onBack={leave}
        backLabel="Settings"
        right={
          <IconButton
            icon={RefreshCw}
            label="Refresh admin data"
            onPress={refresh}
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.intro}>
          <Text variant="h1">Admin dashboard</Text>
          <Text variant="bodySmall" color="textSecondary">
            {profile?.displayName ?? 'Admin'} · Admin access
          </Text>
        </View>

        {stats.isPending ? (
          <LoadingState message="Loading dashboard…" />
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
            <View style={styles.statRow}>
              <Card style={styles.statCard}>
                <StatTile
                  value={String(stats.data.totalUsers)}
                  label="Learners"
                  icon={Users}
                  iconColor={colors.brandPrimary}
                />
              </Card>
              <Card style={styles.statCard}>
                <StatTile
                  value={String(stats.data.activeLearners)}
                  label="Active · 7 days"
                  icon={Activity}
                  iconColor={colors.success}
                />
              </Card>
            </View>
            <View style={styles.statRow}>
              <Card style={styles.statCard}>
                <StatTile
                  value={`${stats.data.completionRatePct}%`}
                  label="Completion rate"
                  icon={ClipboardCheck}
                  iconColor={colors.brandAccent}
                />
              </Card>
              <Card style={styles.statCard}>
                <StatTile
                  value={String(stats.data.pendingReviews)}
                  label="Pending reviews"
                  icon={ShieldCheck}
                  iconColor={colors.warning}
                />
              </Card>
            </View>

            <View style={styles.sectionHead}>
              <Text variant="subtitle">Library</Text>
              <Text variant="caption" color="textSecondary">
                Published content
              </Text>
            </View>
            <Card padded={false}>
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
            </Card>
          </>
        )}

        <View style={styles.sectionHead}>
          <Text variant="subtitle">Manage</Text>
        </View>
        <Card padded={false} onPress={() => router.push('/admin/content')}>
          <View style={styles.linkRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.brandPrimarySoft }]}>
              <LayoutDashboard size={18} color={colors.brandPrimary} strokeWidth={1.8} />
            </View>
            <View style={styles.linkCopy}>
              <Text variant="bodyMedium">Content library</Text>
              <Text variant="caption" color="textSecondary">
                Modules, lessons, quizzes, exercises, challenges and badges
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textTertiary} strokeWidth={1.8} />
          </View>
        </Card>
        <Card padded={false} onPress={() => router.push('/admin/users')}>
          <View style={styles.linkRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.successSoft }]}>
              <Users size={18} color={colors.success} strokeWidth={1.8} />
            </View>
            <View style={styles.linkCopy}>
              <Text variant="bodyMedium">Learners</Text>
              <Text variant="caption" color="textSecondary">
                Progress, search and account-deletion requests
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textTertiary} strokeWidth={1.8} />
          </View>
        </Card>

        <View style={styles.sectionHead}>
          <Text variant="subtitle">Recent admin activity</Text>
          <Text variant="caption" color="textSecondary">
            Latest 6
          </Text>
        </View>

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
            title="No admin activity yet"
            description="Publishing content and handling learner requests will appear here."
          />
        ) : (
          <Card padded={false} style={styles.auditCard}>
            {(audit.data ?? []).map((entry: AdminAuditEntry, index: number) => (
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
            ))}
          </Card>
        )}

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Admin actions are recorded in the audit log.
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
      <Text variant="bodyMedium">{value}</Text>
      <Text variant="label" color="textTertiary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 14 },
  intro: { gap: 6 },
  statRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  countRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  countCell: { flex: 1, alignItems: 'center', gap: 3 },
  countDivider: { width: StyleSheet.hairlineWidth, height: 32 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkCopy: { flex: 1, gap: 2 },
  auditCard: { overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  auditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  auditCopy: { flex: 1, gap: 2 },
  footer: { marginTop: 4 },
});
