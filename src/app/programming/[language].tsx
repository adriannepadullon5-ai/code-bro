import {
  useIsFocused,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import { Lock } from 'lucide-react-native';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { LevelUpBanner } from '@/components/level-up-banner';
import {
  Button,
  Card,
  ErrorState,
  LessonBlockView,
  LoadingState,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { useCompleteLesson, useProgrammingCatalog } from '@/hooks/use-learning';
import { readOffline, writeOffline } from '@/lib/offline-cache';
import {
  buildProgrammingOverview,
  getProgrammingExerciseStatus,
  isProgrammingLanguage,
  PROGRAMMING_LANGUAGE_LABELS,
  programmingLockedMessage,
  languageFromModuleId,
  lessonIdForLanguage,
  type Exercise,
} from '@/lib/programming';
import {
  mergeVisitedIds,
  ProgrammingLanguageTile,
  ProgrammingProblemCard,
  ProgrammingLanguageCard,
} from '@/components/programming/programming-ui';
import { radii, spacing, useTheme } from '@/theme';
import type { LessonCompletionResult } from '@/types';

const CONTENT_MAX_WIDTH = 1120;

/**
 * Guided language screen: the lesson always comes first and is always open.
 * Completing it unlocks only this language's four problems, immediately on this
 * screen. Back always returns to the Programming home.
 */
export default function ProgrammingLanguageScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ language?: string }>();
  const rawLanguage = params.language ?? '';
  const language: ProgrammingLanguage | null = isProgrammingLanguage(rawLanguage)
    ? rawLanguage
    : null;
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const catalog = useProgrammingCatalog();
  const complete = useCompleteLesson();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const lessonRef = useRef<ComponentRef<typeof View>>(null);
  const [lessonY, setLessonY] = useState(0);
  const [visitedIds, setVisitedIds] = useState<string[]>([]);
  const [award, setAward] = useState<LessonCompletionResult | null>(null);
  const [completeError, setCompleteError] = useState(false);

  const overview = useMemo(
    () =>
      buildProgrammingOverview(
        catalog.data?.exercises ?? [],
        catalog.data?.lessons ?? [],
        visitedIds,
      ),
    [catalog.data, visitedIds],
  );

  // Build a mapping from language -> published lessons, ordered by order_index.
  const languageLessons = useMemo(() => {
    if (!catalog.data?.lessons) return [];
    const lessons = catalog.data.lessons.filter(
      (l: any) => languageFromModuleId(l.moduleId) === language,
    );
    const published = lessons.filter((l: any) => l.is_published === true);
    return published.sort((a: any, b: any) => a.orderIndex - b.orderIndex);
  }, [language, catalog.data]);

  const completeError = useState(false)[1];
  const [completePending, setCompletePending] = useState(false);

  // Track the lesson we just completed for the offline cache.
  useEffect(() => {
    let active = true;
    void (async () => {
      const saved = await readOffline<string[]>('programming-visited');
      // Lessons are identified by their language-specific ID (e.g. les-prog-java).
      const languageId = language ? lessonIdForLanguage(language) : '';
      const next = mergeVisitedIds(Array.isArray(saved) ? saved : [], languageId);
      if (!active) return;
      setVisitedIds(next);
      void writeOffline('programming-visited', next).catch(() => {});
    })();
    return () => {
      active = false;
    };
  }, [language]);

  // Sync the completed-state flag whenever the catalog updates.
  useEffect(() => {
    if (language && catalog.data?.lessons) {
      const langLessons = catalog.data.lessons.filter(
        (l: { moduleId: string; is_published: boolean }) =>
          languageFromModuleId(l.moduleId) === language,
      );
      const firstPublished = langLessons.find((l) => l.is_published);
      if (firstPublished) {
        setLessonCompletedState(firstPublished.isCompleted);
      }
    }
  }, [language, catalog.data]);

  const goHome = useCallback(() => {
    router.replace('/(tabs)/programming');
    return true;
  }, [router]);

  useHardwareBack(goHome, isFocused);

  const focusLesson = useCallback(() => {
    scrollRef.current?.scrollTo({ y: Math.max(0, lessonY - 8), animated: true });
    const node = findNodeHandle(lessonRef.current ?? undefined);
    if (node !== undefined) void AccessibilityInfo.setAccessibilityFocus(node);
  }, [lessonY]);

  const handleComplete = async () => {
    if (!language || completePending) return;
    setCompletePending(true);
    try {
      const result = await complete.mutateAsync(lessonIdForLanguage(language));
      setAward(result);
      // Refresh the catalog so the lock state updates immediately.
      void catalog.refetch();
    } catch {
      setCompleteError(true);
    } finally {
      setCompletePending(false);
    }
  };

  const header = (
    <View style={styles.headerWrap}>
      <ScreenHeader title={label} onBack={goHome} backLabel="Programming" />
    </View>
  );

  function renderState(content: ReactNode) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']} wide>
        {header}
        <ScrollView contentContainerStyle={[styles.content, styles.stateContent]}>
          {content}
        </ScrollView>
      </Screen>
    );
  }

  if (!language) {
    return renderState(
      <ErrorState
        title="Language not found"
        description="Choose one of the four programming languages."
        onRetry={goHome}
      />,
    );
  }

  if (catalog.isPending) {
    return renderState(<LoadingState message={`Loading ${label}…`} />);
  }

  if (catalog.isError || !catalog.data) {
    return renderState(
      <ErrorState
        title={`Couldn't load ${label}`}
        description="Check your connection and try again."
        onRetry={() => {
          void catalog.refetch();
        }}
      />,
    );
  }

  // Determine if this language's problems are unlocked.
  // Locked until every published lesson of this language is complete.
  const publishedLessonCount = languageLessons.length;
  const allLessonsCompleted =
    publishedLessonCount === 0
      ? false // no lessons — keep existing behaviour
      : languageLessons.every((l: any) => l.isCompleted === true);
  const unlocked = allLessonsCompleted || award !== null;

  const totalExercises = useMemo(() => {
    if (!catalog.data?.exercises) return 0;
    return catalog.data.exercises.filter(
      (ex: any) => languageFromModuleId(ex.moduleId) === language,
    ).length;
  }, [language, catalog.data]);

  const solvedCount = useMemo(() => {
    if (!catalog.data?.exercises) return 0;
    return catalog.data.exercises.filter(
      (ex: any) => languageFromModuleId(ex.moduleId) === language && ex.isCompleted,
    ).length;
  }, [language, catalog.data]);

  // If there are no lessons at all, fall back to the legacy single-lesson check.
  const legacyLocked =
    publishedLessonCount === 0 ||
    (!allLessonsCompleted && award === null);

  if (legacyLocked) {
    // Fall back to showing the single traditional lesson card.
    const singleLesson = catalog.data.lessons?.find(
      (l: any) =>
        languageFromModuleId(l.moduleId) === language &&
        l.is_published === true,
    );
    const singleLessonId = singleLesson
      ? lessonIdForLanguage(language)
      : language ? `les-prog-${language}` : '';

    return renderState(
      <Screen edges={['top', 'left', 'right', 'bottom']} wide>
        {header}
        <ScrollView
          ref={scrollRef}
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
          <View style={styles.intro}>
            <Text variant="h1">{label} basics</Text>
            <Text variant="body" color="textSecondary">
              Read the lesson first. When you mark it complete, all four {label} problems open below —
              nothing else changes. Answers are checked by safe patterns and never executed.
            </Text>
          </View>

          <View
            ref={lessonRef}
            accessible
            accessibilityLabel={`${label} lesson`}
            testID="programming-language-lesson"
            onLayout={(event) => setLessonY(event.nativeEvent.layout.y)}
            style={styles.lessonAnchor}>
            <Card tone="secondary" style={styles.lessonCard}>
              <View style={styles.lessonHead}>
                <ProgrammingLanguageTile language={language} />
                <View style={styles.lessonHeadCopy}>
                  <Text variant="label" style={{ color: colors.brandPrimary }}>
                    {`LESSON · +${singleLesson?.xpReward ?? 40} XP`}
                  </Text>
                  <Text variant="h2">{singleLesson?.title ?? 'Lesson'}</Text>
                  <Text variant="caption" color="textSecondary">
                    {`${singleLesson?.estimatedMinutes ?? 6} min · always open`}
                  </Text>
                </View>
              </View>

              <Text variant="bodySmall" color="textSecondary">
                {singleLesson?.summary ?? ''}
              </Text>

              <View style={styles.lessonBlocks}>
                {singleLesson?.content.map((block: any, index: number) => (
                  <LessonBlockView key={`${block.type}-${index}`} block={block} />
                ))}
              </View>

              {unlocked ? (
                <View style={styles.successCard} testID="programming-lesson-success">
                  <LevelUpBanner award={award} testID="programming-lesson-level-up" />
                  <Text variant="bodyMedium" color="success">
                    {`Lesson complete · +${singleLesson?.xpReward ?? 40} XP earned`}
                  </Text>
                  <Text variant="caption" color="textSecondary">
                    {`All four ${label} problems are unlocked below.`}
                  </Text>
                </View>
              ) : (
                <View style={styles.completeBlock}>
                  <Button
                    title={`Mark complete (+${singleLesson?.xpReward ?? 40} XP)`}
                    onPress={() => {
                      void handleComplete();
                    }}
                    loading={completePending}
                    testID="programming-mark-complete"
                    accessibilityHint={`Unlocks the four ${label} problems below`}
                  />
                  {completePending || completeError ? (
                    <Text variant="caption" color="danger" testID="programming-complete-error">
                      Couldn&apos;t save your progress. Check your connection and try again.
                    </Text>
                  ) : null}
                </View>
              )}
            </Card>
          </View>

          <View style={styles.problemsSection} testID="programming-language-problems">
            <SectionHeading title="Problems" />
            <Text variant="caption" color="textSecondary">
              {'Locked until the lesson is complete'}
            </Text>

            <Card tone="secondary" style={styles.lockedCard} testID="programming-problems-locked">
              <View style={[styles.lockIcon, { backgroundColor: colors.surface }]>
                <Lock size={20} color={colors.textSecondary} strokeWidth={1.8} />
              </View>
              <Text variant="title">Problems locked</Text>
              <Text variant="bodySmall" color="textSecondary">
                {'Mark the lesson complete above to open the problems.'}
              </Text>
              <Button
                title="Go to lesson"
                variant="outline"
                size="md"
                fullWidth={false}
                onPress={focusLesson}
                testID="programming-focus-lesson"
                accessibilityHint="Scrolls back to the lesson above"
              />
            </Card>
          </View>
        </ScrollView>
      </Screen>
    );
  }

  // ---- Lesson list section (shown when unlocked or when we have lessons) ----
  const lessonListHeader = (
    <View style={styles.lessonListHeader}>
      <SectionHeading title="Lessons" />
      <Text variant="caption" color="textSecondary">
        {`${publishedLessonCount} published lesson${publishedLessonCount !== 1 ? 's' : ''} · ${solvedCount} solved`}
      </Text>
    </View>
  );

  const lessonListIntro = (
    <Text variant="body" color="textSecondary">
      Read the lessons first. When you mark every published lesson complete, all {label} problems open below.
    </Text>
  );

  // Build the list of lesson cards.
  const lessonCards = languageLessons.map((lesson, idx) => (
    <ProgrammingLanguageCard
      key={lesson.id}
      entry={{
        language,
        label: PROGRAMMING_LANGUAGE_LABELS[language],
        moduleId: languageFromModuleId(lesson.moduleId) ?? '',
        lessonId: lessonIdForLanguage(language),
        lessonCompleted: lesson.isCompleted,
        lessonState: lesson.isCompleted
          ? 'completed'
          : lesson.isCompleted === false
            ? 'notStarted'
            : 'inProgress',
        exercises: catalog.data?.exercises?.filter(
          (ex: any) => languageFromModuleId(ex.moduleId) === language,
        ) ?? [],
        solved: catalog.data?.exercises
          ?.filter((ex: any) =>
            languageFromModuleId(ex.moduleId) === language && ex.isCompleted,
          ).length ?? 0,
        total: catalog.data?.exercises
          ?.filter((ex: any) =>
            languageFromModuleId(ex.moduleId) === language,
          ).length ?? 0,
      }}
      index={idx}
      onPress={() => router.push(`/lesson/${lesson.id}`)}
    />
  ));

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} wide>
      {header}
      <ScrollView
        ref={scrollRef}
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
          {unlocked ? (
            // Lessons list shown when unlocked
            <View>{lessonListHeader}</View>
            {lessonCards}
            {lessonListIntro}
            <View style={styles.problemsSection} testID="programming-language-problems">
              <SectionHeading title="Problems" />
              <Text variant="caption" color="textSecondary">
                {`${solvedCount}/${totalExercises} solved · unlocked`}
              </Text>
              {totalExercises > 0 && (
                <View style={styles.problemList}>
                  {catalog.data.exercises
                    ?.filter(
                      (ex: any) =>
                        languageFromModuleId(ex.moduleId) === language,
                    )!.map((ex: any, index) => (
                      <ProgrammingProblemCard
                        key={ex.id}
                        exercise={ex}
                        status={getProgrammingExerciseStatus(ex, {
                          lessonCompleted: allLessonsCompleted,
                        })}
                        index={index}
                        onPress={() => router.push(`/exercise/${ex.id}`)}
                      />
                    ))
                </View>
              )}
              {totalExercises === 0 ? (
                <Text variant="caption" color="textSecondary">
                  {'No exercises found for this language.'}
                </Text>
              ) : null}
            </View>
          ) : (
            // Fall back to the single-lesson view when not yet unlocked
            <View style={styles.lessonListHeader} />
            {lessonCards.length > 0 ? (
              <View>{lessonCards}</View>
            ) : (
              <Text variant="body" color="textSecondary">
                {'No published lessons found.'}
              </Text>
            )}
            {lessonListIntro}
            <View style={styles.problemsSection} testID="programming-language-problems">
              <SectionHeading title="Problems" />
              <Text variant="caption" color="textSecondary">
                {`
                  ${publishedLessonCount === 1
                    ? 'Mark the lesson complete above to open all problems.'
                    : `Mark every published ${label} lesson complete to open all ${publishedLessonCount} problems.`}
                `}
              </Text>

              {publishedLessonCount > 1 ? (
                <Card tone="secondary" style={styles.lockedCard} testID="programming-problems-locked-new">
                  <View style={[styles.lockIcon, { backgroundColor: colors.surface }]>
                    <Lock size={20} color={colors.textSecondary} strokeWidth={1.8} />
                  </View>
                  <Text variant="title">Problems locked</Text>
                  <Text variant="bodySmall" color="textSecondary">
                    {`
                      Mark every published ${label} lesson complete to open all ${publishedLessonCount} problems.
                    `}
                  </Text>
                </Card>
              ) : (
                <Card tone="secondary" style={styles.lockedCard} testID="programming-problems-locked">
                  <View style={[styles.lockIcon, { backgroundColor: colors.surface }]>
                    <Lock size={20} color={colors.textSecondary} strokeWidth={1.8} />
                  </View>
                  <Text variant="title">Problems locked</Text>
                  <Text variant="bodySmall" color="textSecondary">
                    {'
                      Mark the lesson complete above to open all problems.'
                    }}
                  </Text>
                </Card>
              )}
              {unlocked && totalExercises > 0 && (
                <View style={styles.problemList}>
                  {catalog.data.exercises
                    ?.filter(
                      (ex: any) =>
                        languageFromModuleId(ex.moduleId) === language,
                    )!.map((ex: any, index) => (
                      <ProgrammingProblemCard
                        key={ex.id}
                        exercise={ex}
                        status={getProgrammingExerciseStatus(ex, {
                          lessonCompleted: allLessonsCompleted,
                        })}
                        index={index}
                        onPress={() => router.push(`/exercise/${ex.id}`)}
                      />
                    ))
                </View>
              )}
              {totalExercises === 0 ? (
                <Text variant="caption" color="textSecondary">
                  {'No exercises found for this language.'}
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>
      </Screen>
    </Screen>
  );
}
    <Screen edges={['top', 'left', 'right', 'bottom']} wide>
      {header}
      <ScrollView
        ref={scrollRef}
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
        <View style={styles.intro}>
          <Text variant="h1">{label} basics</Text>
          <Text variant="body" color="textSecondary">
            Read the lesson first. When you mark it complete, all four {label} problems open below —
            nothing else changes. Answers are checked by safe patterns and never executed.
          </Text>
        </View>

        <View
          ref={lessonRef}
          accessible
          accessibilityLabel={`${label} lesson`}
          testID="programming-language-lesson"
          onLayout={(event) => setLessonY(event.nativeEvent.layout.y)}
          style={styles.lessonAnchor}>
          <Card tone="secondary" style={styles.lessonCard}>
            <View style={styles.lessonHead}>
              <ProgrammingLanguageTile language={language} />
              <View style={styles.lessonHeadCopy}>
                <Text variant="label" style={{ color: colors.brandPrimary }}>
                  {`LESSON · +${lesson.xpReward} XP`}
                </Text>
                <Text variant="h2">{lesson.title}</Text>
                <Text variant="caption" color="textSecondary">
                  {`${lesson.estimatedMinutes} min · always open`}
                </Text>
              </View>
            </View>

            <Text variant="bodySmall" color="textSecondary">
              {lesson.summary}
            </Text>

            <View style={styles.lessonBlocks}>
              {lesson.content.map((block, index) => (
                <LessonBlockView key={`${block.type}-${index}`} block={block} />
              ))}
            </View>

            {unlocked ? (
              <View style={styles.successCard} testID="programming-lesson-success">
                <LevelUpBanner award={award} testID="programming-lesson-level-up" />
                <Text variant="bodyMedium" color="success">
                  {`Lesson complete · +${lesson.xpReward} XP earned`}
                </Text>
                <Text variant="caption" color="textSecondary">
                  {`All ${exercises.length} ${label} problems are unlocked below.`}
                </Text>
              </View>
            ) : (
              <View style={styles.completeBlock}>
                <Button
                  title={`Mark complete (+${lesson.xpReward} XP)`}
                  onPress={() => {
                    void handleComplete();
                  }}
                  loading={complete.isPending}
                  testID="programming-mark-complete"
                  accessibilityHint={`Unlocks the four ${label} problems below`}
                />
                {completeError ? (
                  <Text variant="caption" color="danger" testID="programming-complete-error">
                    Couldn&apos;t save your progress. Check your connection and try again.
                  </Text>
                ) : null}
              </View>
            )}
          </Card>
        </View>

        <View style={styles.problemsSection} testID="programming-language-problems">
          <SectionHeading title="Problems" />
          <Text variant="caption" color="textSecondary">
            {`${solved}/${exercises.length} solved · ${
              unlocked ? 'unlocked' : `locked until the ${label} lesson is complete`
            }`}
          </Text>

          {unlocked ? (
            <View style={styles.problemList}>
              {exercises.map((exercise, index) => (
                <ProgrammingProblemCard
                  key={exercise.id}
                  exercise={exercise}
                  status={getProgrammingExerciseStatus(exercise, { lessonCompleted: true })}
                  index={index}
                  onPress={() => router.push(`/exercise/${exercise.id}`)}
                />
              ))}
            </View>
          ) : (
            <Card tone="secondary" style={styles.lockedCard} testID="programming-problems-locked">
              <View style={[styles.lockIcon, { backgroundColor: colors.surface }]}>
                <Lock size={20} color={colors.textSecondary} strokeWidth={1.8} />
              </View>
              <Text variant="title">Problems locked</Text>
              <Text variant="bodySmall" color="textSecondary">
                {`${programmingLockedMessage(language)} Mark the lesson complete above to open all ${exercises.length} problems.`}
              </Text>
              <Button
                title="Go to lesson"
                variant="outline"
                size="md"
                fullWidth={false}
                onPress={focusLesson}
                testID="programming-focus-lesson"
                accessibilityHint="Scrolls back to the lesson above"
              />
            </Card>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerWrap: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing['3xl'],
    gap: spacing.lg,
  },
  stateContent: { flexGrow: 1, justifyContent: 'center' },
  intro: { gap: spacing.sm },
  lessonAnchor: { width: '100%' },
  lessonCard: { gap: 12, borderWidth: 1, borderColor: 'transparent' },
  lessonHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minWidth: 0 },
  lessonHeadCopy: { flex: 1, minWidth: 0, gap: 2 },
  lessonBlocks: { gap: 12 },
  successCard: { gap: 6 },
  completeBlock: { gap: 6 },
  problemsSection: { gap: spacing.sm },
  problemList: { gap: spacing.md },
  lockedCard: { gap: 10, alignItems: 'flex-start' },
  lockIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
