import {
  Check,
  CircleCheck,
  Code2,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react-native';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { LevelUpBanner } from '@/components/level-up-banner';
import {
  Button,
  Card,
  ErrorState,
  EXERCISE_GUIDE,
  HelpGuide,
  IconButton,
  LoadingState,
  NO_OUTLINE,
  Screen,
  ScreenHeader,
  Tag,
  Text,
} from '@/components/ui';
import { useExercise, useSubmitExercise } from '@/hooks/use-exercise';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { useTheme } from '@/theme';
import type { Exercise, ExerciseResult } from '@/types';

export default function ExerciseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ exerciseId?: string }>();
  const exerciseId = params.exerciseId ?? '';
  const exerciseQuery = useExercise(exerciseId);
  const exercise = exerciseQuery.data ?? null;

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/learn');
  }, [router]);

  if (exerciseQuery.isPending) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Code exercise" onBack={leave} backLabel="Module" />
        <LoadingState message="Loading exercise…" />
      </Screen>
    );
  }

  if (exerciseQuery.isError || !exercise) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Code exercise" onBack={leave} backLabel="Module" />
        <ErrorState
          title="Couldn't load this exercise"
          description="Check your connection and try again."
          onRetry={() => {
            void exerciseQuery.refetch();
          }}
        />
      </Screen>
    );
  }

  return <ExerciseWorkspace key={exercise.id} exercise={exercise} />;
}

function ExerciseWorkspace({ exercise }: { exercise: Exercise }) {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { colors, typography } = useTheme();
  const submit = useSubmitExercise();

  const [code, setCode] = useState(exercise.starterCode);
  const [revealedHints, setRevealedHints] = useState(0);
  const [result, setResult] = useState<ExerciseResult | null>(null);
  const [practicing, setPracticing] = useState(!exercise.isCompleted);

  const completed = exercise.isCompleted && !practicing;
  const passed = result?.passed === true || completed;
  const dirty = code !== exercise.starterCode;
  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code]);

  const leave = useCallback(() => {
    Keyboard.dismiss();
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/learn');
  }, [router]);

  const handleBack = useCallback(() => {
    if (!dirty || passed || Platform.OS === 'web') {
      leave();
      return true;
    }
    Alert.alert('Leave exercise?', 'Your code is not saved. You can start again from the starter code.', [
      { text: 'Keep coding', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: leave },
    ]);
    return true;
  }, [dirty, leave, passed]);

  useHardwareBack(handleBack, isFocused);

  const handleReset = useCallback(() => {
    setCode(exercise.starterCode);
    setResult(null);
    setPracticing(true);
    Keyboard.dismiss();
  }, [exercise.starterCode]);

  const handleRun = useCallback(async () => {
    if (submit.isPending) return;
    Keyboard.dismiss();
    try {
      const next = await submit.mutateAsync({
        exerciseId: exercise.id,
        code,
        hintsUsed: revealedHints,
      });
      setResult(next);
    } catch {
      // The mutation error state keeps the learner on the editor with their code.
    }
  }, [code, exercise.id, revealedHints, submit]);

  const handlePracticeAgain = useCallback(() => {
    setCode(exercise.starterCode);
    setResult(null);
    setPracticing(true);
    Keyboard.dismiss();
  }, [exercise.starterCode]);

  const hints = exercise.hints ?? [];
  const hasMoreHints = revealedHints < hints.length;
  const isSuccess = result?.passed === true;
  const isFailure = result !== null && !result.passed;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Code exercise"
        onBack={handleBack}
        backLabel="Module"
        right={<IconButton icon={X} label="Close exercise" onPress={handleBack} />}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never">
          <View style={styles.tagRow}>
            <Tag label={exercise.language} tone="accent" />
            <Tag label={`${exercise.xpReward} XP`} tone="brand" />
            {completed ? <Tag label="Completed" tone="success" /> : null}
          </View>

          <Text variant="h1">{exercise.title}</Text>

          <HelpGuide testID="exercise-help" steps={EXERCISE_GUIDE} />

          <Card tone="surface" padded style={styles.taskCard}>
            <View style={styles.cardHead}>
              <View style={[styles.iconCircle, { backgroundColor: colors.brandPrimarySoft }]}>
                <Code2 size={19} color={colors.brandPrimary} strokeWidth={1.8} />
              </View>
              <Text variant="title">Your task</Text>
            </View>
            <Text variant="body" color="textSecondary">
              {exercise.prompt}
            </Text>
          </Card>

          {completed && !result ? (
            <Card tone="surface" padded style={[styles.statusCard, { backgroundColor: colors.successSoft }]}>
              <View style={styles.statusHead}>
                <CircleCheck size={18} color={colors.success} strokeWidth={2} />
                <Text variant="bodySmallMedium" style={{ color: colors.success }}>
                  You already completed this exercise
                </Text>
              </View>
              <Text variant="caption" color="textSecondary">
                Practice again any time. XP is only awarded the first time.
              </Text>
            </Card>
          ) : null}

          {hints.length > 0 ? (
            <Card tone="surface" padded style={styles.hintsCard}>
              <View style={styles.cardHead}>
                <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
                  <Lightbulb size={19} color={colors.warning} strokeWidth={1.8} />
                </View>
                <View style={styles.cardHeadCopy}>
                  <Text variant="title">Need a hint?</Text>
                  <Text variant="caption" color="textSecondary">
                    {revealedHints} of {hints.length} shown · hints are free
                  </Text>
                </View>
              </View>

              {hints.slice(0, revealedHints).map((hint, index) => (
                <View key={`${exercise.id}-hint-${index}`} style={styles.hintRow}>
                  <Text variant="label" color="textSecondary">
                    {index + 1}
                  </Text>
                  <Text variant="bodySmall" color="textSecondary" style={styles.hintText}>
                    {hint}
                  </Text>
                </View>
              ))}

              {hasMoreHints ? (
                <Button
                  title={`Reveal hint ${revealedHints + 1}`}
                  variant="outline"
                  size="sm"
                  fullWidth={false}
                  icon={<Lightbulb size={16} color={colors.textPrimary} strokeWidth={1.8} />}
                  onPress={() => setRevealedHints((count) => count + 1)}
                />
              ) : null}
            </Card>
          ) : null}

          <View
            style={[
              styles.editor,
              { backgroundColor: colors.code.background, borderColor: colors.border },
            ]}>
            <View
              style={[
                styles.editorHeader,
                { backgroundColor: colors.code.header, borderBottomColor: colors.border },
              ]}>
              <Text variant="label" style={{ color: colors.code.muted }}>
                YOUR SOLUTION
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset to starter code"
                onPress={handleReset}
                hitSlop={8}
                style={styles.resetButton}>
                <RotateCcw size={14} color={colors.code.muted} strokeWidth={1.8} />
                <Text variant="caption" style={{ color: colors.code.muted }}>
                  Reset
                </Text>
              </Pressable>
            </View>

            <View style={styles.editorBody}>
              <View style={styles.gutter} pointerEvents="none">
                {Array.from({ length: lineCount }, (_, index) => (
                  <Text
                    key={`line-${index + 1}`}
                    variant="monoSm"
                    style={[styles.gutterLine, { color: colors.code.comment }]}>
                    {index + 1}
                  </Text>
                ))}
              </View>
              <TextInput
                value={code}
                onChangeText={(text) => {
                  setCode(text);
                  if (result) setResult(null);
                  if (!practicing) setPracticing(true);
                }}
                multiline
                scrollEnabled={false}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                selectionColor={colors.brandPrimary}
                accessibilityLabel="Code editor"
                placeholder="Write your solution here"
                placeholderTextColor={colors.code.comment}
                textAlignVertical="top"
                style={[
                  typography.monoSm,
                  styles.codeInput,
                  NO_OUTLINE,
                  { color: colors.code.text, lineHeight: 20 },
                ]}
              />
            </View>
          </View>

          <View style={styles.safeNote}>
            <ShieldCheck size={15} color={colors.textSecondary} strokeWidth={1.8} />
            <Text variant="caption" color="textSecondary" style={styles.safeNoteText}>
              Safe checks only. Your code is inspected for the required pieces and is never executed.
            </Text>
          </View>

          {isFailure && result ? (
            <Card
              tone="surface"
              padded
              style={[
                styles.resultCard,
                { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              ]}
              testID="exercise-result">
              <View style={styles.statusHead}>
                <View style={[styles.resultIcon, { backgroundColor: colors.surface }]}>
                  <X size={16} color={colors.danger} strokeWidth={2.4} />
                </View>
                <Text variant="bodySmallMedium" style={{ color: colors.danger }}>
                  Not quite yet
                </Text>
              </View>
              <Text variant="bodySmall" color="textSecondary">
                {result.message}
              </Text>
            </Card>
          ) : null}

          {isSuccess && result ? (
            <Card
              tone="surface"
              padded
              style={[
                styles.resultCard,
                { backgroundColor: colors.successSoft, borderColor: colors.success },
              ]}
              testID="exercise-result">
              <View style={styles.statusHead}>
                <View style={[styles.resultIcon, { backgroundColor: colors.surface }]}>
                  <Check size={16} color={colors.success} strokeWidth={2.4} />
                </View>
                <Text variant="bodySmallMedium" style={{ color: colors.success }}>
                  Exercise complete
                </Text>
              </View>
              <Text variant="bodySmall" color="textSecondary">
                {result.message}
              </Text>
              {result.output ? (
                <Text variant="monoXs" color="textSecondary">
                  {result.output}
                </Text>
              ) : null}
              <View style={[styles.xpPill, { backgroundColor: colors.surface }]}>
                <Zap size={14} color={colors.actionPrimary} strokeWidth={2} />
                <Text variant="monoMd" style={{ color: colors.actionPrimary }}>
                  {result.xpAwarded > 0 ? `+${result.xpAwarded} XP` : 'No extra XP'}
                </Text>
              </View>
            </Card>
          ) : null}

          {isSuccess && result ? <LevelUpBanner award={result} testID="exercise-level-up" /> : null}

          {submit.isError ? (
            <Card
              tone="surface"
              padded
              style={[
                styles.resultCard,
                { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              ]}>
              <Text variant="bodySmall" color="danger">
                Couldn&apos;t check your solution. Check your connection and try again.
              </Text>
            </Card>
          ) : null}

          <View style={styles.footer}>
            {passed ? (
              <>
                <Button
                  title="Back to module"
                  onPress={leave}
                  icon={<Check size={18} color={colors.onPrimary} strokeWidth={2.2} />}
                />
                <Button
                  title="Practice again"
                  variant="outline"
                  onPress={handlePracticeAgain}
                  icon={<RotateCcw size={17} color={colors.textPrimary} strokeWidth={1.8} />}
                />
              </>
            ) : (
              <Button
                title="Run checks"
                onPress={() => {
                  void handleRun();
                }}
                loading={submit.isPending}
                disabled={code.trim().length === 0}
                icon={<Play size={18} color={colors.onPrimary} strokeWidth={2} />}
                accessibilityHint="Checks the code by pattern without running it"
              />
            )}
            <Text variant="caption" color="textSecondary" style={styles.caption}>
              {passed
                ? 'Completed exercises can be revisited at any time.'
                : 'No code runs on your device or our servers.'}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 12 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  taskCard: { gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardHeadCopy: { flex: 1, gap: 1 },
  iconCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  statusCard: { gap: 6, borderWidth: 1 },
  statusHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hintsCard: { gap: 10 },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  hintText: { flex: 1 },
  editor: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  editorHeader: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  resetButton: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28 },
  editorBody: { flexDirection: 'row', alignItems: 'flex-start' },
  gutter: { paddingLeft: 12, paddingRight: 8, paddingTop: 12, minWidth: 30 },
  gutterLine: { lineHeight: 20, textAlign: 'right', opacity: 0.85 },
  codeInput: {
    flex: 1,
    minHeight: 250,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    includeFontPadding: false,
  },
  safeNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 2 },
  safeNoteText: { flex: 1 },
  resultCard: { gap: 8, borderWidth: 1 },
  resultIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  xpPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  footer: { gap: 10, marginTop: 4 },
  caption: { textAlign: 'center' },
});
