import { useIsFocused, useRouter } from 'expo-router';
import { RefreshCw, Search, Users } from 'lucide-react-native';
import { useCallback, useDeferredValue, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AdminHeader, AdminMetric, AdminPanel } from '@/components/admin';
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingState,
  ProgressBar,
  Screen,
  Tag,
  Text,
} from '@/components/ui';
import { useAdminUsers, useHandleDeletionRequest } from '@/hooks/use-admin';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme';
import type { AdminUserRow } from '@/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function formatNumber(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function initialsFrom(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) return '?';
  return parts.map((part) => part[0]!.toUpperCase()).join('');
}

function isOpenRequest(user: AdminUserRow): boolean {
  return Boolean(user.deletionRequestedAt) && !user.deletionRequestHandledAt;
}

function progressValue(user: AdminUserRow): number {
  return user.lessonsTotal > 0 ? Math.min(1, user.lessonsCompleted / user.lessonsTotal) : 0;
}

function LearnerRow({ user, wide }: { user: AdminUserRow; wide: boolean }) {
  const progress = progressValue(user);
  const accessibilityLabel = `${user.displayName}, level ${user.level}, ${user.xp} XP, ${user.streakCurrent} day streak, ${user.lessonsCompleted} of ${user.lessonsTotal} lessons`;

  if (wide) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel} style={styles.tableRow}>
        <View style={styles.userCell}>
          <Avatar
            initials={initialsFrom(user.displayName)}
            size={38}
            accessibilityLabel={user.displayName}
          />
          <View style={styles.userCopy}>
            <Text variant="bodySmallMedium" numberOfLines={1}>
              {user.displayName}
            </Text>
            <Text variant="caption" color="textTertiary" numberOfLines={1}>
              {user.id.slice(0, 8)}
            </Text>
          </View>
        </View>
        <View style={styles.roleCell}>
          {user.isAdmin ? <Tag label="Admin" tone="brand" /> : <Tag label="Learner" tone="neutral" />}
        </View>
        <View style={styles.progressCell}>
          <ProgressBar
            value={progress}
            height={6}
            accessibilityLabel={`${user.displayName} lesson progress`}
          />
          <Text variant="caption" color="textSecondary">
            {user.lessonsTotal > 0
              ? `${user.lessonsCompleted}/${user.lessonsTotal}`
              : 'No lessons'}
          </Text>
        </View>
        <View style={styles.joinedCell}>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {formatDate(user.joinedAt)}
          </Text>
        </View>
        <View style={styles.statusCell}>
          {isOpenRequest(user) ? (
            <Tag label="Deletion" tone="warning" />
          ) : (
            <Text variant="caption" color="textTertiary">
              —
            </Text>
          )}
        </View>
      </View>
    );
  }

  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={styles.phoneRow}>
      <View style={styles.phoneRowHead}>
        <Avatar initials={initialsFrom(user.displayName)} accessibilityLabel={user.displayName} />
        <View style={styles.phoneRowCopy}>
          <View style={styles.nameRow}>
            <Text variant="bodySmallMedium" numberOfLines={1} style={styles.name}>
              {user.displayName}
            </Text>
            {user.isAdmin ? <Tag label="Admin" tone="brand" /> : null}
          </View>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            Level {user.level} · {formatNumber(user.xp)} XP · {user.streakCurrent}-day streak
          </Text>
        </View>
        {isOpenRequest(user) ? <Tag label="Deletion" tone="warning" /> : null}
      </View>
      <View style={styles.progressRow}>
        <ProgressBar
          value={progress}
          height={6}
          accessibilityLabel={`${user.displayName} lesson progress`}
          style={styles.progressBar}
        />
        <Text variant="caption" color="textTertiary">
          {user.lessonsTotal > 0 ? `${user.lessonsCompleted}/${user.lessonsTotal}` : 'No lessons'}
        </Text>
      </View>
      <Text variant="caption" color="textTertiary">
        Joined {formatDate(user.joinedAt)}
      </Text>
    </View>
  );
}

function DeletionRequestCard({
  user,
  onHandle,
  handling,
  error,
}: {
  user: AdminUserRow;
  onHandle: () => void;
  handling: boolean;
  error: string | null;
}) {
  const { colors } = useTheme();

  const confirm = () => {
    confirmAction({
      title: 'Mark this request as handled?',
      message: `${user.displayName}'s account and progress stay untouched. This only clears the request from the review queue; support still performs the deletion.`,
      confirmLabel: 'Mark handled',
      onConfirm: onHandle,
    });
  };

  return (
    <View style={[styles.requestCard, { borderColor: colors.border }]}>
      <View style={styles.requestHead}>
        <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
          <Users size={17} color={colors.warning} strokeWidth={1.8} />
        </View>
        <View style={styles.requestCopy}>
          <Text variant="bodySmallMedium" numberOfLines={1}>
            {user.displayName}
          </Text>
          <Text variant="caption" color="textSecondary">
            Requested {formatDate(user.deletionRequestedAt)}
          </Text>
        </View>
        <Button
          title="Mark handled"
          variant="outline"
          size="sm"
          loading={handling}
          onPress={confirm}
        />
      </View>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export default function AdminUsersScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const users = useAdminUsers(deferredSearch.trim());
  const handleRequest = useHandleDeletionRequest();
  const wide = width >= 900;

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/admin');
    return true;
  }, [router]);

  useHardwareBack(leave, isFocused);

  const rows = users.data ?? [];
  const pending = rows.filter(isOpenRequest);

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title="Users"
        breadcrumb={['Console', 'Users']}
        subtitle="Accounts, access levels and support queues"
        right={
          <IconButton
            icon={RefreshCw}
            label="Refresh learners"
            onPress={() => {
              void users.refetch();
            }}
            variant="ghost"
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never">
        {users.isPending ? (
          <LoadingState message="Loading users…" />
        ) : users.isError ? (
          <ErrorState
            title="Couldn't load users"
            description="Check your connection and try again."
            onRetry={() => {
              void users.refetch();
            }}
          />
        ) : (
          <>
            <View style={styles.metrics}>
              <AdminMetric label="Accounts" value={String(rows.length)} hint="Current result set" tone="brand" />
              <AdminMetric
                label="Admins"
                value={String(rows.filter((user) => user.isAdmin).length)}
                hint="Elevated access"
              />
              <AdminMetric
                label="Open requests"
                value={String(pending.length)}
                hint="Deletion queue"
                tone="warning"
              />
            </View>

            {pending.length > 0 ? (
              <AdminPanel
                title="Action required"
                subtitle="Deletion requests awaiting review"
                action={<Tag label={`${pending.length} open`} tone="warning" />}>
                {pending.map((user) => (
                  <DeletionRequestCard
                    key={user.id}
                    user={user}
                    handling={handleRequest.isPending && handleRequest.variables === user.id}
                    error={
                      handleRequest.isError && handleRequest.variables === user.id
                        ? handleRequest.error.message
                        : null
                    }
                    onHandle={() => handleRequest.mutate(user.id)}
                  />
                ))}
              </AdminPanel>
            ) : null}

            <AdminPanel
              title="User directory"
              subtitle={wide ? 'Select a row for more details' : 'Search and review accounts'}
              action={
                <View style={styles.searchBox}>
                  <Input
                    leftIcon={Search}
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Search name"
                    accessibilityLabel="Search learners"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                  />
                </View>
              }>
              {wide && rows.length > 0 ? (
                <View style={[styles.tableHead, { borderBottomColor: colors.border }]}>
                  <Text variant="label" color="textTertiary" style={styles.userCell}>
                    ACCOUNT
                  </Text>
                  <Text variant="label" color="textTertiary" style={styles.roleCell}>
                    ROLE
                  </Text>
                  <Text variant="label" color="textTertiary" style={styles.progressCell}>
                    PROGRESS
                  </Text>
                  <Text variant="label" color="textTertiary" style={styles.joinedCell}>
                    JOINED
                  </Text>
                  <Text variant="label" color="textTertiary" style={styles.statusCell}>
                    STATUS
                  </Text>
                </View>
              ) : null}

              {rows.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title={deferredSearch.trim() ? 'No matching users' : 'No users yet'}
                  description={
                    deferredSearch.trim()
                      ? 'Try a different display name.'
                      : 'Accounts appear here after registration.'
                  }
                />
              ) : (
                rows.map((user, index) => (
                  <View key={user.id}>
                    {index > 0 ? (
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    ) : null}
                    <LearnerRow user={user} wide={wide} />
                  </View>
                ))
              )}
            </AdminPanel>

            <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
              Admins can review requests, but cannot impersonate users or edit progress.
            </Text>
          </>
        )}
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
  searchBox: { width: 220 },
  tableHead: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  userCell: { flex: 2, flexDirection: 'row', alignItems: 'center', gap: 10 },
  userCopy: { flex: 1, gap: 1 },
  roleCell: { flex: 1 },
  progressCell: { flex: 1, gap: 4 },
  joinedCell: { flex: 1 },
  statusCell: { flex: 1 },
  phoneRow: { gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  phoneRowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  phoneRowCopy: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBar: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  requestCard: { gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderWidth: StyleSheet.hairlineWidth },
  requestHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  requestCopy: { flex: 1, gap: 1 },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { marginTop: 2 },
});
