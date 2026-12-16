import { useRouter } from 'expo-router';
import { ChevronDown, ChevronRight, FileText, FolderOpen, Plus, RefreshCw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { AdminHeader, AdminMetric, AdminPanel } from '@admin/components/admin';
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
import { useAdminContent } from '@admin/hooks/use-admin';
import { adminTableMode } from '@admin/lib/admin-layout';
import { useTheme } from '@/theme';
import type {
  AdminContentItem,
} from '@admin/types/admin';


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

type ContentSortKey = 'title' | 'id' | 'status';
type ContentSortDirection = 'asc' | 'desc';

function ContentSortHeader({
  label,
  active,
  direction,
  onPress,
}: {
  label: string;
  active: boolean;
  direction: ContentSortDirection;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sort by ${label}${active ? `, ${direction}` : ''}`}
      onPress={onPress}
      style={styles.sortHeader}>
      <Text
        variant="label"
        color={active ? 'textPrimary' : 'textTertiary'}
        maxFontSizeMultiplier={2}
        style={styles.sortLabel}>
        {label.toUpperCase()}
      </Text>
      <ChevronDown
        size={14}
        color={active ? colors.adminAccent : colors.textTertiary}
        strokeWidth={2}
      />
    </Pressable>
  );
}

export default function AdminContentScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { colors, radii, scheme } = useTheme();
  const [entity, setEntity] = useState<Entity>('lesson');
  const [status, setStatus] = useState<ContentStatus>('all');
  const [sortKey, setSortKey] = useState<ContentSortKey>('title');
  const [direction, setDirection] = useState<ContentSortDirection>('asc');
  const query = useAdminContent(entity, status);
  const wide = adminTableMode(width) === 'table';

  const items = useMemo(() => {
    const rows = [...(query.data ?? [])];
    rows.sort((a, b) => {
      let result = 0;
      if (sortKey === 'title') result = a.title.localeCompare(b.title);
      if (sortKey === 'id') result = a.contentId.localeCompare(b.contentId);
      if (sortKey === 'status') result = a.status.localeCompare(b.status);
      return direction === 'asc' ? result : -result;
    });
    return rows;
  }, [query.data, sortKey, direction]);

  const changeSort = (key: ContentSortKey) => {
    if (key === sortKey) {
      setDirection((value) => (value === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setDirection('asc');
  };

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
        style={{ flex: 1 }}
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
                        backgroundColor: selected ? colors.adminAccent : colors.surfaceSecondary,
                        borderColor: selected ? colors.adminAccent : 'transparent',
                      },
                    ]}>
                    <Text
                      variant="captionMedium"
                      maxFontSizeMultiplier={2}
                      style={[
                        styles.chipLabel,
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
                  <View style={styles.titleCell}>
                    <ContentSortHeader
                      label="Title"
                      active={sortKey === 'title'}
                      direction={direction}
                      onPress={() => changeSort('title')}
                    />
                  </View>
                  <View style={styles.idCell}>
                    <ContentSortHeader
                      label="Record ID"
                      active={sortKey === 'id'}
                      direction={direction}
                      onPress={() => changeSort('id')}
                    />
                  </View>
                  <View style={styles.statusCell}>
                    <ContentSortHeader
                      label="Status"
                      active={sortKey === 'status'}
                      direction={direction}
                      onPress={() => changeSort('status')}
                    />
                  </View>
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
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  chipLabel: {
    minHeight: 24,
    lineHeight: 20,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sortHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 4,
  },
  sortLabel: {
    minHeight: 24,
    lineHeight: 20,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  tableHead: {
    minHeight: 44,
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
