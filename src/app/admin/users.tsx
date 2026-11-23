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
  Screen,
  Tag,
  Text,
} from '@/components/ui';
import { useAdminUsers, useDeleteUser, useHandleDeletionRequest } from '@/hooks/use-admin';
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

function roleLabel(user: AdminUserRow): string {
  return user.isAdmin ? 'Admin' : 'Member';
}

function statusLabel(user: AdminUserRow): string {
  return isOpenRequest(user) ? 'Deletion request open' : 'No open request';
}

type UserRowProps = {
  user: AdminUserRow;
  wide: boolean;
  onDelete: () => void;
  deleting: boolean;
  deleteError: string | null;
};

function UserRow({ user, wide, onDelete, deleting, deleteError }: UserRowProps) {
  const role = roleLabel(user);
  const status = statusLabel(user);
  const accessibilityLabel = `${user.displayName}, ${role}, joined ${formatDate(user.joinedAt)}, ${status}`;
  const deleteButton = (
    <Button
      title="Delete"
      variant="danger"
      size="sm"
      fullWidth={false}
      loading={deleting}
      disabled={user.isAdmin}
      accessibilityHint={
        user.isAdmin ? 'Admin accounts cannot be deleted' : `Permanently delete ${user.displayName}`
      }
      onPress={onDelete}
    />
  );
  const errorText = deleteError ? (
    <Text variant="caption" color="danger" numberOfLines={2}>
      {deleteError}
    </Text>
  ) : null;

  if (wide) {
    return (
      <View style={styles.tableRow}>
        <View accessible accessibilityLabel={accessibilityLabel} style={styles.rowData}>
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
            <Tag label={role} tone={user.isAdmin ? 'brand' : 'neutral'} />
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
                Clear
              </Text>
            )}
          </View>
        </View>
        <View style={styles.actionCell}>
          {deleteButton}
          {errorText}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.phoneRow}>
      <View accessible accessibilityLabel={accessibilityLabel} style={styles.phoneData}>
        <View style={styles.phoneRowHead}>
          <Avatar initials={initialsFrom(user.displayName)} accessibilityLabel={user.displayName} />
          <View style={styles.phoneRowCopy}>
            <View style={styles.nameRow}>
              <Text variant="bodySmallMedium" numberOfLines={1} style={styles.name}>
                {user.displayName}
              </Text>
              <Tag label={role} tone={user.isAdmin ? 'brand' : 'neutral'} />
            </View>
            <Text variant="caption" color="textTertiary" numberOfLines={1}>
              {user.id.slice(0, 8)}
            </Text>
          </View>
          {isOpenRequest(user) ? <Tag label="Deletion" tone="warning" /> : null}
        </View>
        <View style={styles.phoneMeta}>
          <Text variant="caption" color="textSecondary">
            Joined {formatDate(user.joinedAt)}
          </Text>
          <Text variant="caption" color={isOpenRequest(user) ? 'warning' : 'textTertiary'}>
            {status}
          </Text>
        </View>
      </View>
      <View style={styles.phoneActions}>
        {deleteButton}
        {errorText}
      </View>
    </View>
  );
}

type DeletionRequestCardProps = {
  user: AdminUserRow;
  onHandle: () => void;
  handling: boolean;
  handleError: string | null;
  onDelete: () => void;
  deleting: boolean;
  deleteError: string | null;
};

function DeletionRequestCard({
  user,
  onHandle,
  handling,
  handleError,
  onDelete,
  deleting,
  deleteError,
}: DeletionRequestCardProps) {
  const { colors } = useTheme();

  const confirmHandle = () => {
    confirmAction({
      title: 'Mark this request as handled?',
      message: `${user.displayName}'s account stays untouched. This only clears the request from the review queue.`,
      confirmLabel: 'Mark handled',
      onConfirm: onHandle,
    });
  };

  const confirmDelete = () => {
    confirmAction({
      title: `Delete ${user.displayName}?`,
      message: 'This permanently deletes the account, progress and badges. It cannot be undone.',
      confirmLabel: 'Delete user',
      destructive: true,
      onConfirm: onDelete,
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
        <View style={styles.requestActions}>
          <Button
            title="Mark handled"
            variant="outline"
            size="sm"
            loading={handling}
            onPress={confirmHandle}
          />
          <Button
            title="Delete user"
            variant="danger"
            size="sm"
            loading={deleting}
            onPress={confirmDelete}
          />
        </View>
      </View>
      {handleError ? (
        <Text variant="caption" color="danger">
          {handleError}
        </Text>
      ) : null}
      {deleteError ? (
        <Text variant="caption" color="danger">
          {deleteError}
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
  const deleteUser = useDeleteUser();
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
            label="Refresh users"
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
                    handleError={
                      handleRequest.isError && handleRequest.variables === user.id
                        ? handleRequest.error.message
                        : null
                    }
                    onHandle={() => handleRequest.mutate(user.id)}
                    deleting={deleteUser.isPending && deleteUser.variables === user.id}
                    deleteError={
                      deleteUser.isError && deleteUser.variables === user.id
                        ? deleteUser.error.message
                        : null
                    }
                    onDelete={() => deleteUser.mutate(user.id)}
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
                    accessibilityLabel="Search users"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                  />
                </View>
              }>
              {wide && rows.length > 0 ? (
                <View style={[styles.tableHead, { borderBottomColor: colors.border }]}>
                  <View style={styles.rowData}>
                    <Text variant="label" color="textTertiary" style={styles.userCell}>
                      ACCOUNT
                    </Text>
                    <Text variant="label" color="textTertiary" style={styles.roleCell}>
                      ROLE
                    </Text>
                    <Text variant="label" color="textTertiary" style={styles.joinedCell}>
                      JOINED
                    </Text>
                    <Text variant="label" color="textTertiary" style={styles.statusCell}>
                      STATUS
                    </Text>
                  </View>
                  <Text variant="label" color="textTertiary" style={styles.actionCell}>
                    ACTIONS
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
                    <UserRow
                      user={user}
                      wide={wide}
                      onDelete={() => deleteUser.mutate(user.id)}
                      deleting={deleteUser.isPending && deleteUser.variables === user.id}
                      deleteError={
                        deleteUser.isError && deleteUser.variables === user.id
                          ? deleteUser.error.message
                          : null
                      }
                    />
                  </View>
                ))
              )}
            </AdminPanel>

            <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
              Admins can review requests and delete non-admin accounts. They cannot impersonate users or edit XP.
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
  rowData: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  userCell: { flex: 2, flexDirection: 'row', alignItems: 'center', gap: 10 },
  userCopy: { flex: 1, gap: 1 },
  roleCell: { flex: 1 },
  joinedCell: { flex: 1 },
  statusCell: { flex: 1 },
  actionCell: { width: 92, gap: 4 },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  phoneData: { flex: 1, gap: 8 },
  phoneRowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  phoneRowCopy: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1 },
  phoneMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  phoneActions: { width: 88, gap: 4 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  requestCard: { gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderWidth: StyleSheet.hairlineWidth },
  requestHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  requestCopy: { flex: 1, gap: 1 },
  requestActions: { width: 120, gap: 6 },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { marginTop: 2 },
});
