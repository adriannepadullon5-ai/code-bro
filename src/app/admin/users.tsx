import { useIsFocused, useRouter } from 'expo-router';
import { RefreshCw, Search, UserRound, Users } from 'lucide-react-native';
import { useCallback, useDeferredValue, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  LoadingState,
  ProgressBar,
  Screen,
  ScreenHeader,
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

function LearnerRow({ user }: { user: AdminUserRow }) {
  const progress =
    user.lessonsTotal > 0 ? Math.min(1, user.lessonsCompleted / user.lessonsTotal) : 0;

  return (
    <View
      accessible
      accessibilityLabel={`${user.displayName}, level ${user.level}, ${user.xp} XP, ${user.streakCurrent} day streak, ${user.lessonsCompleted} of ${user.lessonsTotal} lessons`}
      style={styles.learnerRow}>
      <Avatar initials={initialsFrom(user.displayName)} accessibilityLabel={user.displayName} />
      <View style={styles.learnerCopy}>
        <View style={styles.nameRow}>
          <Text variant="bodySmallMedium" numberOfLines={1} style={styles.name}>
            {user.displayName}
          </Text>
          {user.isAdmin ? <Tag label="Admin" tone="brand" /> : null}
        </View>
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          Level {user.level} · {formatNumber(user.xp)} XP · {user.streakCurrent}-day streak
        </Text>
        <View style={styles.progressRow}>
          <ProgressBar
            value={progress}
            height={6}
            accessibilityLabel={`${user.displayName} lesson progress`}
            style={styles.progressBar}
          />
          <Text variant="caption" color="textTertiary">
            {user.lessonsTotal > 0
              ? `${user.lessonsCompleted}/${user.lessonsTotal}`
              : 'No lessons'}
          </Text>
        </View>
        <Text variant="caption" color="textTertiary">
          Joined {formatDate(user.joinedAt)}
        </Text>
      </View>
      {isOpenRequest(user) ? <Tag label="Deletion" tone="warning" /> : null}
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
    <Card style={styles.requestCard}>
      <View style={styles.requestHead}>
        <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
          <UserRound size={18} color={colors.warning} strokeWidth={1.8} />
        </View>
        <View style={styles.requestCopy}>
          <Text variant="bodyMedium" numberOfLines={1}>
            {user.displayName}
          </Text>
          <Text variant="caption" color="textSecondary">
            Requested {formatDate(user.deletionRequestedAt)}
          </Text>
        </View>
      </View>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
      <Button
        title="Mark handled"
        variant="outline"
        size="md"
        loading={handling}
        onPress={confirm}
      />
    </Card>
  );
}

export default function AdminUsersScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const users = useAdminUsers(deferredSearch.trim());
  const handleRequest = useHandleDeletionRequest();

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
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Users"
        onBack={leave}
        backLabel="Admin"
        right={
          <IconButton
            icon={RefreshCw}
            label="Refresh learners"
            onPress={() => {
              void users.refetch();
            }}
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never">
        <View style={styles.intro}>
          <Text variant="h1">Learners</Text>
          <Text variant="bodySmall" color="textSecondary">
            Display name, level, XP, streak and lesson progress. Every admin action is
            recorded in the audit log.
          </Text>
        </View>

        <Input
          leftIcon={Search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by display name"
          accessibilityLabel="Search learners"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />

        {users.isPending ? (
          <LoadingState message="Loading learners…" />
        ) : users.isError ? (
          <ErrorState
            title="Couldn't load learners"
            description="Check your connection and try again."
            onRetry={() => {
              void users.refetch();
            }}
          />
        ) : (
          <>
            {pending.length > 0 ? (
              <>
                <View style={styles.sectionHead}>
                  <Text variant="subtitle">Deletion requests</Text>
                  <Tag label={`${pending.length} open`} tone="warning" />
                </View>
                {pending.map((user) => (
                  <DeletionRequestCard
                    key={user.id}
                    user={user}
                    handling={
                      handleRequest.isPending && handleRequest.variables === user.id
                    }
                    error={
                      handleRequest.isError && handleRequest.variables === user.id
                        ? handleRequest.error.message
                        : null
                    }
                    onHandle={() => handleRequest.mutate(user.id)}
                  />
                ))}
              </>
            ) : null}

            <View style={styles.sectionHead}>
              <Text variant="subtitle">All learners</Text>
              <Text variant="caption" color="textSecondary">
                {rows.length}
              </Text>
            </View>

            {rows.length === 0 ? (
              <EmptyState
                icon={Users}
                title={deferredSearch.trim() ? 'No learners match' : 'No learners yet'}
                description={
                  deferredSearch.trim()
                    ? 'Try a different display name.'
                    : 'Learners appear here after they register.'
                }
              />
            ) : (
              <Card padded={false} style={styles.list}>
                {rows.map((user, index) => (
                  <View key={user.id}>
                    {index > 0 ? (
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    ) : null}
                    <LearnerRow user={user} />
                  </View>
                ))}
              </Card>
            )}
          </>
        )}

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Admins can review requests, but cannot impersonate learners or edit XP.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 14 },
  intro: { gap: 6 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  requestCard: { gap: 12 },
  requestHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  requestCopy: { flex: 1, gap: 2 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  learnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  learnerCopy: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBar: { flex: 1 },
  footer: { marginTop: 4 },
});
