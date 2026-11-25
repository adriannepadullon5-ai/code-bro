import { useNetworkState } from 'expo-network';
import { useRouter } from 'expo-router';
import { CodeXml } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { useNavChrome } from '@/components/navigation/nav-chrome-context';
import {
  buildFilterOptions,
  buildLanguageGroups,
  getExerciseStatus,
  getTutorialStatus,
  isWideProgrammingLayout,
  mergeVisitedIds,
  ProgrammingHeroCard,
  ProgrammingProblemCard,
  ProgrammingTutorialCard,
  type LanguageFilter,
} from '@/components/programming/programming-ui';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  ScreenHeader,
  SectionHeading,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { useProgrammingCatalog } from '@/hooks/use-learning';
import { readOffline, writeOffline } from '@/lib/offline-cache';
import { EXERCISE_KIND_LABELS } from '@/lib/programming';
import { radii, sizes, spacing, useTheme } from '@/theme';

const CONTENT_MAX_WIDTH = 1120;

/**
 * The Programming panel is the single learner surface for every programming
 * tutorial and problem. It reads the same backend data as Learn, but Learn
 * hides the programming path so the two tabs never duplicate the content.
 */
export default function ProgrammingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const navChrome = useNavChrome();
  const network = useNetworkState();
  const catalog = useProgrammingCatalog();
  const [filter, setFilter] = useState<LanguageFilter>('all');
  const [visitedIds, setVisitedIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void readOffline<string[]>('programming-visited').then((ids) => {
      if (active && Array.isArray(ids)) setVisitedIds(ids);
    });
    return () => {
      active = false;
    };
  }, []);

  const markVisited = (id: string) => {
    setVisitedIds((current) => {
      const next = mergeVisitedIds(current, id);
      void writeOffline('programming-visited', next).catch(() => {});
      return next;
    });
  };

  const offline = network.isConnected === false;
  const isWide = isWideProgrammingLayout(width);

  const modules = useMemo(() => catalog.data?.modules ?? [], [catalog.data?.modules]);
  const lessons = catalog.data?.lessons ?? [];
  const exercises = useMemo(() => catalog.data?.exercises ?? [], [catalog.data?.exercises]);

  const moduleById = useMemo(
    () => new Map(modules.map((module) => [module.id, module])),
    [modules],
  );
  const filterOptions = useMemo(() => buildFilterOptions(exercises), [exercises]);
  const visibleProblems = useMemo(
    () =>
      filter === 'all' ? exercises : exercises.filter((exercise) => exercise.language === filter),
    [exercises, filter],
  );
  const languageGroups = useMemo(
    () => (filter === 'all' ? buildLanguageGroups(exercises) : []),
    [exercises, filter],
  );

  const tutorialsDone = lessons.filter((lesson) => lesson.isCompleted).length;
  const problemsDone = exercises.filter((exercise) => exercise.isCompleted).length;

  const nextLesson = lessons.find((lesson) => !lesson.isCompleted && !lesson.isLocked);
  const nextExercise = exercises.find((exercise) => !exercise.isCompleted);
  const continueHint = nextLesson
    ? `Continue with ${nextLesson.title}`
    : nextExercise
      ? `Continue with ${nextExercise.title}`
      : 'Review a tutorial or problem you already finished';

  const continueLab = () => {
    if (nextLesson) {
      router.push(`/lesson/${nextLesson.id}`);
      return;
    }
    if (nextExercise) {
      router.push(`/exercise/${nextExercise.id}`);
      return;
    }
    if (lessons[0]) router.push(`/lesson/${lessons[0].id}`);
    else if (exercises[0]) router.push(`/exercise/${exercises[0].id}`);
  };

  const header = (
    <View style={styles.headerWrap}>
      <ScreenHeader
        title="Programming"
        left={
          navChrome ? undefined : (
            <View
              testID="programming-header-icon"
              accessible
              accessibilityRole="image"
              accessibilityLabel="Programming code lab"
              style={[
                styles.headerIcon,
                { backgroundColor: colors.surface, borderRadius: radii.md },
              ]}>
              <CodeXml size={sizes.icon} color={colors.brandPrimary} strokeWidth={1.8} />
            </View>
          )
        }
      />
    </View>
  );

  function renderState(content: ReactNode) {
    return (
      <Screen edges={['top', 'left', 'right']} wide>
        {header}
        <ScrollView contentContainerStyle={[styles.content, styles.stateContent]}>
          {content}
        </ScrollView>
      </Screen>
    );
  }

  if (catalog.isPending) {
    return renderState(<LoadingState message="Loading your code lab…" />);
  }

  if (catalog.isError || !catalog.data) {
    return renderState(
      <>
        {offline ? <OfflineNotice saved={false} /> : null}
        <ErrorState
          title="Couldn't load the code lab"
          description={
            offline
              ? 'You are offline and no saved code lab is available yet. Reconnect and try again.'
              : 'Check your connection and pull to refresh.'
          }
          onRetry={() => {
            void catalog.refetch();
          }}
        />
      </>,
    );
  }

  const renderProblem = (exercise: (typeof exercises)[number], index: number) => (
    <ProgrammingProblemCard
      key={exercise.id}
      exercise={exercise}
      status={getExerciseStatus(exercise, {
        locked: moduleById.get(exercise.moduleId)?.isLocked,
        attempted: visitedIds.includes(exercise.id),
      })}
      kindLabel={EXERCISE_KIND_LABELS[exercise.kind]}
      index={index}
      onPress={() => {
        markVisited(exercise.id);
        router.push(`/exercise/${exercise.id}`);
      }}
    />
  );

  return (
    <Screen edges={['top', 'left', 'right']} wide>
      {header}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        refreshControl={
          <RefreshControl
            refreshing={catalog.isRefetching}
            onRefresh={() => {
              void catalog.refetch();
            }}
          />
        }>
        {offline ? <OfflineNotice saved /> : null}

        <ProgrammingHeroCard
          problemsDone={problemsDone}
          problemsTotal={exercises.length}
          tutorialsDone={tutorialsDone}
          tutorialsTotal={lessons.length}
          continueHint={continueHint}
          onContinue={continueLab}
        />

        <SectionHeading title="Tutorials" />
        {lessons.length === 0 ? (
          <EmptyState
            mascotLine="No tutorials are published yet."
            title="Nothing to read yet"
            description="Pull to refresh when new lessons are ready."
          />
        ) : (
          <View style={styles.tutorialGrid}>
            {lessons.map((lesson, index) => (
              <ProgrammingTutorialCard
                key={lesson.id}
                lesson={lesson}
                status={getTutorialStatus(lesson, { attempted: visitedIds.includes(lesson.id) })}
                wide={isWide}
                index={index}
                onPress={() => {
                  markVisited(lesson.id);
                  router.push(`/lesson/${lesson.id}`);
                }}
              />
            ))}
          </View>
        )}

        <SectionHeading title="Problems" />
        <SegmentedControl<LanguageFilter>
          options={filterOptions}
          value={filter}
          onChange={setFilter}
          accessibilityLabel="Filter programming problems by language"
          testID="programming-filter"
          scrollable
          minHeight={48}
        />

        {visibleProblems.length === 0 ? (
          <EmptyState
            mascotLine="No problems match that language yet."
            title="No problems for this filter"
            description="Choose another language tab to keep practising."
          />
        ) : filter === 'all' ? (
          languageGroups.map((group) => (
            <View key={group.language} style={styles.problemGroup}>
              <SectionHeading title={`${group.label} problems`} />
              {group.items.map((exercise, index) => renderProblem(exercise, index))}
            </View>
          ))
        ) : (
          visibleProblems.map((exercise, index) => renderProblem(exercise, index))
        )}
      </ScrollView>
    </Screen>
  );
}

function OfflineNotice({ saved }: { saved: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      testID="programming-offline"
      style={[styles.offline, { backgroundColor: colors.surfaceSecondary }]}>
      <Text variant="captionMedium" color="warning">
        {saved
          ? 'Offline — showing your last saved code lab'
          : 'Offline — connect to load your code lab'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerWrap: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  headerIcon: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing['3xl'],
    gap: spacing.lg,
  },
  stateContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  tutorialGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  problemGroup: {
    gap: spacing.md,
  },
  offline: {
    padding: spacing.sm,
    borderRadius: radii.md,
    alignItems: 'center',
  },
});
