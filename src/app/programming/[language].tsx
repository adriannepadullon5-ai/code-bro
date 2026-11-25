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
  type ProgrammingLanguage,
} from '@/lib/programming';
import {
  mergeVisitedIds,
  ProgrammingLanguageTile,
  ProgrammingProblemCard,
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
  const entry = overview.languages.find((item) => item.language === language) ?? null;
  const lesson = entry?.lesson ?? null;
  const lessonId = entry?.lessonId ?? (language ? `les-prog-${language}` : '');
  const label = language ? PROGRAMMING_LANGUAGE_LABELS[language] : 'Programming';
  const exercises = entry?.exercises ?? [];
  const solved = entry?.solved ?? 0;
  const lessonCompleted = entry?.lessonCompleted === true;
  const unlocked = lessonCompleted || award !== null;

  useEffect(() => {
    let active = true;
    void (async () => {
      const saved = await readOffline<string[]>('programming-visited');
      const next = mergeVisitedIds(Array.isArray(saved) ? saved : [], lessonId);
      if (!active) return;
      setVisitedIds(next);
      void writeOffline('programming-visited', next).catch(() => {});
    })();
    return () => {
      active = false;
    };
  }, [lessonId]);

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
    if (!lessonId || complete.isPending) return;
    setCompleteError(false);
    try {
      const result = await complete.mutateAsync(lessonId);
      setAward(result);
    } catch {
      setCompleteError(true);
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

  if (catalog.isError || !catalog.data || !lesson) {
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
