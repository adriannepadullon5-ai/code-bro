import { useIsFocused, useRouter } from 'expo-router';
import { ChevronRight, FileText, FolderOpen, Plus, RefreshCw } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Screen,
  ScreenHeader,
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
  const { colors, radii } = useTheme();
  const [entity, setEntity] = useState<Entity>('lesson');
  const [status, setStatus] = useState<ContentStatus>('all');
  const query = useAdminContent(entity, status);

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

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Content"
        onBack={leave}
        backLabel="Admin"
        right={
          <View style={styles.headerActions}>
            <IconButton
              icon={Plus}
              label={`New ${entity}`}
              onPress={() => router.push(`/admin/content/${entity}/new`)}
            />
            <IconButton
              icon={RefreshCw}
              label="Refresh content"
              onPress={() => {
                void query.refetch();
              }}
            />
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.intro}>
          <Text variant="h1">Content library</Text>
          <Text variant="bodySmall" color="textSecondary">
            Open any item to edit it, or add new content. Drafts stay hidden from learners.
          </Text>
        </View>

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
                    borderRadius: radii.pill,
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

        <View style={styles.sectionHead}>
          <Text variant="subtitle">{entityLabel}</Text>
          <Text variant="caption" color="textSecondary">
            {query.isPending ? 'Loading…' : `${items.length} ${items.length === 1 ? 'item' : 'items'}`}
          </Text>
        </View>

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
          <Card padded={false} style={styles.list}>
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
                  <View style={styles.rowCopy}>
                    <Text variant="bodySmallMedium" numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text variant="caption" color="textTertiary" numberOfLines={1}>
                      {item.contentId}
                    </Text>
                  </View>
                  <Tag
                    label={item.status === 'draft' ? 'Draft' : 'Published'}
                    tone={item.status === 'draft' ? 'warning' : 'success'}
                  />
                  <ChevronRight size={18} color={colors.textTertiary} strokeWidth={1.8} />
                </Pressable>
              </View>
            ))}
          </Card>
        )}

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Drafts stay hidden from learners until published.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 14 },
  intro: { gap: 6 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  list: { overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowCopy: { flex: 1, gap: 2 },
  footer: { marginTop: 4 },
});
