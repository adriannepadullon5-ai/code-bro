import { useIsFocused, useRouter } from 'expo-router';
import { ChevronRight, FileText, FolderOpen, Plus, RefreshCw } from 'lucide-react-native';
import { useCallback, useState } from 'react';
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
  SegmentedControl,
  Tag,
  Text,
  type SegmentedOption,
} from '@/components/ui';
import { useAdminContent } from '@/hooks/use-admin';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { useTheme } from '@/theme';
import type { AdminContentItem } from '@/types';

const ENTITIES = [
  { value: 'module', label: 'Modules' },
  { value: 'lesson', label: 'Lessons' },
  { value: 'quiz', label: 'Quizzes' },
  { value: 'exercise', label: 'Exercises' },
  { value: 'challenge', label: 'Challenges' },
  { value: 'badge', label: 'Badges' },
] as const;

type Entity = (typeof ENTITIES)[number]['value'];
type ContentStatus = 'all' | 'published' | 'draft';

const STATUS_OPTIONS: SegmentedOption<ContentStatus>[] = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
];

function emptyCopy(status: ContentStatus): { title: string; description: string } {
  if (status === 'draft') {
    return {
      title: 'No drafts',
      description: 'Everything in this library is published. New drafts will appear here.',
    };
  }
  if (status === 'published') {
    return {
      title: 'Nothing published yet',
      description: 'Publish a draft to make it visible to learners.',
    };
  }
  return {
    title: 'No content yet',
    description: 'Content added through the admin suite will appear here.',
  };
}

export default function AdminContentScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const { colors, radii } = useTheme();
  const [entity, setEntity] = useState<Entity>('lesson');
  const [status, setStatus] = useState<ContentStatus>('all');
  const query = useAdminContent(entity, status);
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

  const items = query.data ?? [];
  const empty = emptyCopy(status);
  const entityLabel = ENTITIES.find((option) => option.value === entity)?.label ?? 'Content';
  const published = items.filter((item) => item.status === 'published').length;

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title="Content"
        breadcrumb={['Console', 'Content']}
        subtitle="Create, edit and publish learning records"
        right={
          <View style={styles.headerActions}>
            <IconButton
              icon={Plus}
              label={`New ${entity}`}
              onPress={() => router.push(`/admin/content/${entity}/new`)}
              variant="ghost"
            />
            <IconButton
              icon={RefreshCw}
              label="Refresh content"
              onPress={() => {
                void query.refetch();
              }}
              variant="ghost"
            />
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <AdminPanel title="Filters" subtitle="Choose a record type and publication state">
          <View style={styles.filters}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}>
              {ENTITIES.map((option) => {
                const selected = option.value === entity;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.label}
                    onPress={() => setEntity(option.value)}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radii.sm,
                        backgroundColor: selected ? colors.brandPrimarySoft : colors.surfaceSecondary,
                        borderColor: selected ? colors.brandPrimary : 'transparent',
                      },
                    ]}>
                    <Text
                      variant="captionMedium"
                      style={{ color: selected ? colors.brandPrimary : colors.textSecondary }}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <SegmentedControl
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              accessibilityLabel="Content status"
            />
          </View>
        </AdminPanel>

        <View style={styles.metrics}>
          <AdminMetric label="Records" value={String(items.length)} hint="Current view" tone="brand" />
          <AdminMetric label="Published" value={String(published)} hint="Visible to learners" tone="success" />
          <AdminMetric
            label="Drafts"
            value={String(items.length - published)}
            hint="Hidden from learners"
            tone="warning"
          />
        </View>

        <AdminPanel
          title={`${entityLabel} records`}
          subtitle={query.isPending ? 'Loading…' : `${items.length} matching records`}
          action={<Text variant="caption" color="textTertiary">{entity.toUpperCase()}</Text>}>
          {query.isPending ? (
            <LoadingState message="Loading content…" />
          ) : query.isError ? (
            <ErrorState
              title="Couldn't load content"
              description="Check your connection and try again."
              onRetry={() => {
                void query.refetch();
              }}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={status === 'all' ? FolderOpen : FileText}
              title={empty.title}
              description={empty.description}
            />
          ) : (
            <View>
              {wide ? (
                <View style={[styles.tableHead, { borderBottomColor: colors.border }]}>
                  <Text variant="label" color="textTertiary" style={styles.titleCell}>
                    TITLE
                  </Text>
                  <Text variant="label" color="textTertiary" style={styles.idCell}>
                    RECORD ID
                  </Text>
                  <Text variant="label" color="textTertiary" style={styles.statusCell}>
                    STATUS
                  </Text>
                  <View style={styles.chevronCell} />
                </View>
              ) : null}
              {items.map((item: AdminContentItem, index: number) => (
                <View key={`${item.entity}:${item.contentId}`}>
                  {index > 0 ? (
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.title}, ${item.status}`}
                    onPress={() => router.push(`/admin/content/${item.entity}/${item.contentId}`)}
                    style={({ pressed }) => [
                      styles.row,
                      pressed ? { backgroundColor: colors.surfaceSecondary } : null,
                    ]}>
                    <View style={styles.titleCell}>
                      <Text variant="bodySmallMedium" numberOfLines={wide ? 1 : 2}>
                        {item.title}
                      </Text>
                      {!wide ? (
                        <Text variant="caption" color="textTertiary" numberOfLines={1}>
                          {item.contentId}
                        </Text>
                      ) : null}
                    </View>
                    {wide ? (
                      <Text variant="caption" color="textTertiary" numberOfLines={1} style={styles.idCell}>
                        {item.contentId}
                      </Text>
                    ) : null}
                    <View style={styles.statusCell}>
                      <Tag
                        label={item.status === 'draft' ? 'Draft' : 'Published'}
                        tone={item.status === 'draft' ? 'warning' : 'success'}
                      />
                    </View>
                    <View style={styles.chevronCell}>
                      <ChevronRight size={17} color={colors.textTertiary} strokeWidth={1.8} />
                    </View>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </AdminPanel>

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Drafts stay hidden from learners until published.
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
  filters: { gap: 12, paddingVertical: 12 },
  chips: { gap: 8, paddingHorizontal: 14 },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tableHead: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  titleCell: { flex: 2, gap: 1 },
  idCell: { flex: 1 },
  statusCell: { width: 84, alignItems: 'flex-start' },
  chevronCell: { width: 20, alignItems: 'flex-end' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  footer: { marginTop: 2 },
});
