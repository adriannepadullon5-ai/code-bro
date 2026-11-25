import { Play, X } from 'lucide-react-native';
import { useLocalSearchParams, useIsFocused, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LevelUpBanner } from '@/components/level-up-banner';
import { Button, ErrorState, IconButton, LessonBlockView, LoadingState, ProgressBar, Screen, ScreenHeader, Text } from '@/components/ui';
import { useCompleteLesson, useLessonDetail } from '@/hooks/use-learning';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { useTheme } from '@/theme';
import type { LessonCompletionResult } from '@/types';

export default function LessonViewerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ lessonId?: string }>();
  const lessonId = params.lessonId ?? '';
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const detail = useLessonDetail(lessonId);
  const complete = useCompleteLesson();
  const [completedXp, setCompletedXp] = useState<number | null>(null);
  const [award, setAward] = useState<LessonCompletionResult | null>(null);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/(tabs)/learn');
    return true;
  }, [router]);

  useHardwareBack(handleBack, isFocused);

  const handleComplete = useCallback(async () => {
    const result = await complete.mutateAsync(lessonId);
    setCompletedXp(result.xpAwarded);
    setAward(result);
  }, [complete, lessonId]);

  const lesson = detail.data?.lesson ?? null;
  const module = detail.data?.module ?? null;
  const lessons = detail.data?.lessons ?? [];
  const moduleTitle = module?.title ?? 'Lesson';

  const progress = lessons.length > 0 ? lessons.filter((entry) => entry.isCompleted).length / lessons.length : 0;

  const lockedCard = (
    <View style={styles.lockedCard}>
      <Text variant="h3">This lesson is locked</Text>
      <Text variant="bodySmall" color="textSecondary" style={styles.lockedDescription}>
        {complete.isPending ? undefined : `Complete the previous lessons in “${module?.title ?? 'this module'}” to unlock it.`}
      </Text>
      <Button title="Back to module" onPress={() => router.back()} variant="outline" fullWidth={false} />
    </View>
  );

  if (detail.isPending) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <LessonScreenHeader moduleTitle={moduleTitle} />
        <LoadingState message="Loading lesson…" />
      </Screen>
    );
  }

  if (detail.isError || !lesson) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <LessonScreenHeader moduleTitle={moduleTitle} />
        <ErrorState
          title="Couldn't load this lesson"
          description="Check your connection and pull to refresh."
          onRetry={() => {
            void detail.refetch();
          }}
        />
      </Screen>
    );
  }

  if (lesson.isLocked) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <LessonScreenHeader moduleTitle={moduleTitle} />
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never">
          {lockedCard}
        </ScrollView>
      </Screen>
    );
  }

  const isDone = lesson.isCompleted;
  const nextLesson = !isDone ? lessons.find((entry) => entry.orderIndex > lesson.orderIndex) ?? null : null;

  const content = (
    <>
      <View style={styles.headerRow}>
        <Text variant="label" style={[styles.lessonCounter, { color: colors.brandPrimary }]}>
          LESSON {lesson.orderIndex} OF {lessons.length}
        </Text>
        <Text variant="caption" color="textSecondary">
          {lesson.estimatedMinutes} min
        </Text>
      </View>
      <ProgressBar value={progress} accessibilityLabel="Lesson progress" />

      <Text variant="h1">{lesson.title}</Text>
      <Text variant="bodySmall" color="textSecondary" style={styles.summary}>
        {lesson.summary}
      </Text>

      {lesson.content.map((block, index) => (
        <LessonBlockView key={`${block.type}-${index}`} block={block} />
      ))}

      {isDone ? (
        <View style={styles.doneCard}>
          <LevelUpBanner award={award} testID="lesson-level-up" />
          <Text variant="bodyMedium" color="success">
            Lesson complete{completedXp ? ` · +${completedXp} XP` : ''}
          </Text>
          <Button
            title={nextLesson ? 'Next lesson' : 'Back to module'}
            icon={nextLesson ? <Play size={18} color={colors.onPrimary} strokeWidth={2} /> : undefined}
            onPress={() => {
              if (nextLesson) {
                router.replace(`/lesson/${nextLesson.id}`);
              } else {
                router.back();
              }
            }}
          />
        </View>
      ) : (
        <Button
          title="Complete lesson"
          onPress={() => {
            void handleComplete();
          }}
          loading={complete.isPending}
          accessibilityHint="Ends the lesson and awards XP once"
        />
      )}
    </>
  );

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <LessonScreenHeader moduleTitle={moduleTitle} />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        {content}
      </ScrollView>
    </Screen>
  );
}

function LessonScreenHeader({ moduleTitle }: { moduleTitle: string }) {
  const router = useRouter();

  const handleClose = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/learn');
  }, [router]);

  return (
    <ScreenHeader
      title={moduleTitle}
      onBack={() => router.back()}
      backLabel="Module"
      right={
        <IconButton icon={X} label="Close lesson" onPress={handleClose} />
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 12 },
  lockedCard: { alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 40, paddingBottom: 40 },
  lockedDescription: { textAlign: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  lessonCounter: {},
  summary: { marginTop: -6 },
  doneCard: { gap: 12, marginTop: 8 },
});
