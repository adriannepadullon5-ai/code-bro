import { Bookmark, CircleCheck, Code2, LockKeyhole, Play, ShieldCheck } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  ScreenHeader,
  SectionHeading,
  Tag,
  Text,
} from '@/components/ui';
import { ModuleIcon } from '@/components/module-icon';
import { useModuleDetail } from '@/hooks/use-learning';
import { lessonLockReason, moduleLockReason } from '@/lib/lock-reason';
import { useTheme } from '@/theme';

type LessonState = 'completed' | 'current' | 'locked' | 'upcoming';

export default function ModuleDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ moduleId?: string }>();
  const moduleId = params.moduleId ?? '';
  const { colors } = useTheme();
  const detail = useModuleDetail(moduleId);
  const [refreshing] = useState(false);

  const isLoading = detail.isPending;
  const isError = detail.isError;
  const module = detail.data?.module ?? null;
  const lessons = detail.data?.lessons ?? [];
  const quiz = detail.data?.quiz ?? null;
  const exercises = detail.data?.exercises ?? [];

  const content: ReactNode = (() => {
    if (!module) {
      return (
        <EmptyState
          mascotLine="That module is gone. Your learning path is still here."
          title="Module not found"
          description="This module may have been retired. Head back to your learning path."
          actionLabel="Back to learning"
          onAction={() => {
            router.replace('/(tabs)/learn');
          }}
        />
      );
    }

    const currentModule = module;

    if (currentModule.isLocked) {
      const reason =
        moduleLockReason(detail.data?.modules ?? [], module) ?? 'Complete the earlier modules in this path to unlock it.';
      return (
        <View style={styles.lockedCard}>
          <ModuleIcon name={currentModule.icon} size={40} />
          <Text variant="h3">{currentModule.title}</Text>
          <Text variant="bodySmall" color="textSecondary" style={styles.lockedDescription}>
            {currentModule.description}
          </Text>
          <Text variant="bodySmall" color="warning" style={styles.lockedReason}>
            {reason}
          </Text>
          <Button title="Back to learning" onPress={() => { router.back(); }} variant="outline" fullWidth={false} />
        </View>
      );
    }

    const resumeLesson =
      lessons.find((lesson) => !lesson.isCompleted) ?? lessons.find((lesson) => !lesson.isLocked) ?? lessons[0];
    const completedCount = lessons.filter((lesson) => lesson.isCompleted).length;
    const totalMinutes = lessons.reduce((total, lesson) => total + lesson.estimatedMinutes, 0);
    const progress = lessons.length > 0 ? completedCount / lessons.length : 0;
    const quizReady = lessons.length > 0 && completedCount >= lessons.length;

    return (
      <>
        <View style={styles.headerRow}>
          <Tag label={currentModule.difficulty.toUpperCase()} tone="brand" />
          <Text variant="bodySmall" color="textSecondary">
            {lessons.length} lessons · {totalMinutes} min · {Math.round(progress * 100)}%
          </Text>
        </View>

        <Text variant="h1">{currentModule.title}</Text>
        <Text variant="bodySmall" color="textSecondary" style={styles.moduleDescription}>
          {currentModule.description}
        </Text>

        <Card tone="surface" style={styles.learnCard}>
          <Text variant="title">What you&apos;ll learn</Text>
          <Text variant="bodySmall" color="textSecondary" style={styles.learnCopy}>
            {currentModule.description}
          </Text>
        </Card>

        <SectionHeading title="Your lessons" />

        {lessons.map((lesson) => {
          const state: LessonState = lesson.isCompleted
            ? 'completed'
            : lesson.isLocked
              ? 'locked'
              : !resumeLesson || resumeLesson.id !== lesson.id
                ? 'upcoming'
                : 'current';
          const lockedReason = lesson.isLocked ? lessonLockReason(lessons, lesson) : null;

          // One interactive element per row. Card is a plain View here so the
          // outer Pressable (or the locked row's View) is the only button on web.
          const row = (
            <Card tone="surface" padded={false} style={styles.lessonCard}>
              <View style={styles.lessonRow}>
                <View style={styles.lessonIcon}>
                  {state === 'completed' ? (
                    <CircleCheck size={19} color={colors.success} strokeWidth={1.8} />
                  ) : state === 'locked' ? (
                    <LockKeyhole size={17} color={colors.textSecondary} strokeWidth={1.8} />
                  ) : (
                    <Play size={16} color={colors.brandPrimary} strokeWidth={1.8} />
                  )}
                </View>
                <View style={styles.lessonCopy}>
                  <Text variant="bodySmallMedium">{lesson.title}</Text>
                  <Text variant="caption" color="textSecondary">
                    {lesson.estimatedMinutes} min ·{' '}
                    {state === 'completed' ? 'Completed' : state === 'locked' ? 'Locked' : state === 'current' ? 'Continue' : 'Start'}
                  </Text>
                </View>
              </View>
              {lockedReason ? <Text variant="caption" color="warning">{lockedReason}</Text> : null}
            </Card>
          );

          if (state === 'locked') {
            return (
              <View key={lesson.id} testID={`lesson-row-${lesson.id}`} style={styles.lessonItem}>
                {row}
              </View>
            );
          }

          return (
            <Pressable
              key={lesson.id}
              testID={`lesson-row-${lesson.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${lesson.title}, ${state}`}
              onPress={() => router.push(`/lesson/${lesson.id}`)}
              style={({ pressed }) => [styles.lessonItem, pressed ? { opacity: 0.9 } : null]}>
              {row}
            </Pressable>
          );
        })}

        {exercises.length > 0 ? (
          <>
            <SectionHeading title="Practice" />
            {exercises.map((exercise) => (
              <Card
                key={exercise.id}
                tone="surface"
                padded={false}
                onPress={() => router.push(`/exercise/${exercise.id}`)}
                accessibilityLabel={`${exercise.isCompleted ? 'Review' : 'Start'} exercise: ${exercise.title}`}
                style={styles.lessonCard}
                testID={`exercise-card-${exercise.id}`}>
                <View style={styles.lessonRow}>
                  <View style={styles.lessonIcon}>
                    {exercise.isCompleted ? (
                      <CircleCheck size={19} color={colors.success} strokeWidth={1.8} />
                    ) : (
                      <Code2 size={18} color={colors.brandPrimary} strokeWidth={1.8} />
                    )}
                  </View>
                  <View style={styles.lessonCopy}>
                    <Text variant="bodySmallMedium">{exercise.title}</Text>
                    <Text variant="caption" color="textSecondary">
                      {exercise.language.toUpperCase()} · {exercise.xpReward} XP ·{' '}
                      {exercise.isCompleted ? 'Completed' : 'Start'}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </>
        ) : null}

        {quiz ? (
          <Card
            tone="surface"
            padded={false}
            style={styles.quizCard}
            onPress={quizReady ? () => router.push(`/quiz/${quiz.id}`) : undefined}
            accessibilityLabel={quizReady ? `Take the knowledge check: ${quiz.title}` : `Knowledge check locked: ${quiz.title}`}
            testID="quiz-card">
            <View style={styles.lessonRow}>
              <View style={styles.lessonIcon}>
                {quizReady ? (
                  <ShieldCheck size={17} color={colors.success} strokeWidth={1.8} />
                ) : (
                  <LockKeyhole size={17} color={colors.textSecondary} strokeWidth={1.8} />
                )}
              </View>
              <View style={styles.lessonCopy}>
                <Text variant="bodySmallMedium">Knowledge check</Text>
                <Text variant="caption" color="textSecondary">
                  {quiz.questionCount} questions · {quizReady ? 'Ready to take' : 'Locked'}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}

        {resumeLesson ? (
          <Button
            title={currentModule.isCompleted ? `Review module · ${resumeLesson.orderIndex}` : `Resume lesson ${resumeLesson.orderIndex}`}
            icon={<Play size={18} color={colors.onPrimary} strokeWidth={2} />}
            onPress={() => router.push(`/lesson/${resumeLesson.id}`)}
          />
        ) : null}
      </>
    );
  })();

  return (
    <ModuleScreenShell moduleId={moduleId}>
      {isLoading ? (
        <LoadingState message="Loading module…" />
      ) : isError || !module ? (
        <ErrorState
          title="Couldn't load this module"
          description="Check your connection and pull to refresh."
          onRetry={() => {
            void detail.refetch();
          }}
        />
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { void detail.refetch(); }} tintColor={colors.brandPrimary} colors={[colors.brandPrimary]} />
          }
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never">
          {content}
        </ScrollView>
      )}
    </ModuleScreenShell>
  );
}

function ModuleScreenShell({ moduleId, children }: { moduleId: string; children: ReactNode }) {
  const router = useRouter();
  const { colors } = useTheme();
  void moduleId;
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Module overview"
        onBack={() => router.back()}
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
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  moduleDescription: { marginTop: -6 },
  learnCard: { gap: 8, padding: 16 },
  learnCopy: { marginTop: 4 },
  lockedCard: { alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32, paddingTop: 40, paddingBottom: 40 },
  lockedDescription: { textAlign: 'center' },
  lockedReason: { textAlign: 'center', fontWeight: '600' },
  lessonItem: { borderRadius: 16 },
  lessonCard: { borderRadius: 16 },
  lessonRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  lessonIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  lessonCopy: { flex: 1, gap: 2 },
  quizCard: { borderRadius: 16 },
  bookmarkButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
