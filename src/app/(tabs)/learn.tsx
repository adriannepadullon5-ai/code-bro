import { Bookmark, CircleCheck, LockKeyhole, Play, Search } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  ProgressBar,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Tag,
  Text,
} from '@/components/ui';
import { ModuleIcon } from '@/components/module-icon';
import { useProgress } from '@/hooks/use-progress';
import { moduleLockReason, pathLockReason } from '@/lib/lock-reason';
import { PROGRAMMING_PATH_ID } from '@/lib/programming';
import { useTheme } from '@/theme';
import type { LearningModule, LearningPath } from '@/types';

type LearnFilter = 'all' | 'in_progress' | 'completed';

const filterOptions: { value: LearnFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
];

type ModuleRow = {
  module: LearningModule;
  reason: string | null;
};

type PathGroup = {
  path: LearningPath;
  pathIndex: number;
  modules: ModuleRow[];
};

export default function LearnScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const progress = useProgress();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LearnFilter>('all');

  // Programming lives in its own tab, so it is intentionally absent here.
  const overview = useMemo(() => {
    const paths = (progress.data?.paths ?? []).filter(
      (path) => path.id !== PROGRAMMING_PATH_ID,
    );
    return {
      paths,
      modules: paths.map((path) =>
        (progress.data?.modules ?? []).filter((module) => module.pathId === path.id),
      ),
    };
  }, [progress.data]);

  const groups = useMemo<PathGroup[]>(() => {
    const data = overview;
    const pathList = data.paths;
    const moduleEntries = data.modules;
    const search = query.trim().toLowerCase();
    const result: PathGroup[] = [];
    pathList.forEach((path, pathIndex) => {
      const moduleList = moduleEntries[pathIndex] ?? [];
      const modules: ModuleRow[] = [];
      moduleList.forEach((module) => {
        const haystack = [path.title, path.description, module.title, module.description]
          .join(' ')
          .toLowerCase();
        const matchesQuery = !search || haystack.includes(search);
        const status: LearnFilter = module.isCompleted ? 'completed' : module.isLocked || module.completedLessons === 0 ? 'all' : 'in_progress';
        const matchesFilter = filter === 'all' || filter === status;
        const reason = module.isLocked
          ? moduleLockReason(moduleList, module) ?? pathLockReason(pathList, moduleEntries, pathIndex)
          : null;
        if (matchesQuery && matchesFilter) {
          modules.push({ module, reason });
        }
      });
      if (modules.length > 0) {
        result.push({ path, pathIndex, modules });
      }
    });
    return result;
  }, [filter, overview, query]);

  if (progress.isPending) {
    return (
      <Screen edges={['top', 'left', 'right']}>
        <ScreenHeader title="Learning path" />
        <LoadingState message="Loading your learning path…" />
      </Screen>
    );
  }

  if (progress.isError) {
    return (
      <Screen edges={['top', 'left', 'right']}>
        <ScreenHeader title="Learning path" />
        <ErrorState
          title="Couldn't load your learning path"
          description="Check your connection and pull to refresh."
          onRetry={() => {
            void progress.refetch();
          }}
        />
      </Screen>
    );
  }

  const refreshing = progress.isRefetching;

  const content = groups.length === 0 ? (
    <EmptyState
      mascotLine="Nothing matched that search — try a different topic."
      title="No modules found"
      description={
        query.trim() ? `Nothing matches “${query.trim()}”. Try another topic.` : 'No modules match this filter yet.'
      }
      actionLabel="Clear filters"
      onAction={() => {
        setQuery('');
        setFilter('all');
      }}
    />
  ) : (
    groups.map((group) => (
      <View key={group.path.id} style={styles.group}>
        <View style={styles.pathHeader}>
          <ModuleIcon name={group.path.icon} size={34} />
          <View style={styles.pathCopy}>
            <Text variant="h3">{group.path.title}</Text>
            <Text variant="caption" color="textSecondary" numberOfLines={2}>
              {group.path.description}
            </Text>
          </View>
          <Tag label={group.path.difficulty.toUpperCase()} tone="brand" />
        </View>
        <Text variant="caption" color="textSecondary" style={styles.pathMeta}>
          {group.modules.filter((row) => row.module.isCompleted).length}/{group.modules.length} modules complete
        </Text>
        {group.modules.map(({ module, reason }) => (
          <LearnModuleCard
            key={module.id}
            module={module}
            reason={reason}
            onOpen={module.isLocked ? undefined : () => router.push(`/module/${module.id}`)}
          />
        ))}
      </View>
    ))
  );

  return (
    <Screen edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Learning path"
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open bookmarks"
            onPress={() => {}}
            style={styles.bookmarkButton}>
            <Bookmark size={22} color={colors.textSecondary} strokeWidth={1.8} />
          </Pressable>
        }
      />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void progress.refetch();
            }}
            tintColor={colors.brandPrimary}
            colors={[colors.brandPrimary]}
          />
        }
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <Text variant="h1">Build your defenses</Text>
        <Text variant="bodySmall" color="textSecondary" style={styles.intro}>
          Short lessons, real habits. Pick a path and climb.
        </Text>

        <View style={styles.searchRow}>
          <Input
            leftIcon={Search}
            placeholder="Find a topic or lesson"
            value={query}
            onChangeText={setQuery}
            containerStyle={styles.search}
          />
        </View>

        <SegmentedControl<LearnFilter>
          accessibilityLabel="Filter modules"
          options={filterOptions}
          value={filter}
          onChange={setFilter}
          style={styles.filter}
        />

        {content}
      </ScrollView>
    </Screen>
  );
}

function LearnModuleCard({
  module,
  reason,
  onOpen,
}: {
  module: LearningModule;
  reason: string | null;
  onOpen?: () => void;
}) {
  const { colors } = useTheme();
  const openable = module.isLocked ? false : Boolean(onOpen);
  const progress = module.lessonCount > 0 ? module.completedLessons / module.lessonCount : 0;

  // One interactive element per card. react-native-web renders Pressable as a
  // <button>, so a pressable Card inside this Pressable would nest <button>s
  // on web. Card stays a plain View; this wrapper owns the press and labels.
  const card = (
    <Card tone={module.isLocked ? 'surface' : 'secondary'} padded={false} style={styles.card}>
      <View style={[styles.cardInner, { padding: 14 }]}>
        <View style={styles.cardRow}>
          <ModuleIcon name={module.icon} size={34} />
          <View style={styles.cardCopy}>
            <Text variant="bodyMedium">{module.title}</Text>
            <Text variant="caption" color="textSecondary" numberOfLines={2}>
              {module.description}
            </Text>
            <Text variant="caption" color="textSecondary">
              {module.lessonCount} lessons · {Math.round(progress * 100)}% complete
            </Text>
            <ProgressBar value={progress} accessibilityLabel={`${module.title} progress`} />
          </View>
          {module.isLocked ? (
            <LockKeyhole size={20} color={colors.textSecondary} strokeWidth={1.8} />
          ) : module.isCompleted ? (
            <CircleCheck size={20} color={colors.success} strokeWidth={1.8} />
          ) : (
            <Play size={20} color={colors.brandPrimary} strokeWidth={1.8} />
          )}
        </View>
        {reason ? <Text variant="caption" color="warning">{reason}</Text> : null}
      </View>
    </Card>
  );

  if (!openable) {
    return card;
  }

  return (
    <Pressable
      testID={`module-card-${module.id}`}
      accessibilityRole="button"
      accessibilityLabel={module.isCompleted ? `${module.title} module completed` : module.title}
      onPress={onOpen}
      style={({ pressed }) => [styles.cardWrap, pressed ? { opacity: 0.85 } : null]}>
      {card}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, gap: 14 },
  intro: { marginTop: -6 },
  searchRow: { marginTop: 2 },
  search: { width: '100%' },
  filter: { width: '100%' },
  group: { gap: 10 },
  pathHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  pathCopy: { flex: 1, gap: 2 },
  pathMeta: { marginTop: -6 },
  cardWrap: { borderRadius: 16 },
  card: { borderRadius: 16 },
  cardInner: { gap: 8 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardCopy: { flex: 1, gap: 2 },
  bookmarkButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
