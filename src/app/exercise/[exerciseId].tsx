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
import { HINT_FREE_BONUS_XP } from '@/lib/exercise-runner';
import { EXERCISE_KIND_LABELS, isProgrammingExerciseId } from '@/lib/programming';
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
    router.replace(
      isProgrammingExerciseId(exerciseId) ? '/(tabs)/programming' : '/(tabs)/learn',
    );
  }, [exerciseId, router]);

  if (exerciseQuery.isPending) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Code exercise" onBack={leave} backLabel="Practice" />
        <LoadingState message="Loading exercise…" />
      </Screen>
    );
  }

  if (exerciseQuery.isError || !exercise) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Code exercise" onBack={leave} backLabel="Practice" />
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

  const isFillBlank = exercise.kind === 'fill-in-the-blank';
  const isArrange = exercise.kind === 'arrange-code';
  const initialCode = isFillBlank || isArrange ? '' : exercise.starterCode;

  const [code, setCode] = useState(initialCode);
  const [orderedIndices, setOrderedIndices] = useState<number[]>([]);
  const [revealedHints, setRevealedHints] = useState(0);
  const [result, setResult] = useState<ExerciseResult | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [solutionShown, setSolutionShown] = useState(false);
  const [practicing, setPracticing] = useState(!exercise.isCompleted);

  const availableLines = useMemo(
    () => exercise.starterCode.split('\n').filter((line) => line.length > 0),
    [exercise.starterCode],
  );

  const completed = exercise.isCompleted && !practicing;
  const passed = result?.passed === true || completed;
  const dirty = code !== initialCode;
  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code]);
  const canShowSolution = failedAttempts >= 3 && !passed && Boolean(exercise.solution);
  const backLabel = isProgrammingExerciseId(exercise.id) ? 'Programming' : 'Module';

  const leave = useCallback(() => {
    Keyboard.dismiss();
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(
      isProgrammingExerciseId(exercise.id) ? '/(tabs)/programming' : '/(tabs)/learn',
    );
  }, [exercise.id, router]);

  const handleBack = useCallback(() => {
    if (!dirty || passed || Platform.OS === 'web') {
      leave();
      return true;
    }
    Alert.alert('Leave exercise?', 'Your answer is not saved. You can start again from the starter code.', [
      { text: 'Keep working', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: leave },
    ]);
    return true;
  }, [dirty, leave, passed]);

  useHardwareBack(handleBack, isFocused);

  const handleReset = useCallback(() => {
    setCode(initialCode);
    setOrderedIndices([]);
    setResult(null);
    setFailedAttempts(0);
    setSolutionShown(false);
    setPracticing(true);
    Keyboard.dismiss();
  }, [initialCode]);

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
      if (next.passed) {
        setFailedAttempts(0);
        setSolutionShown(false);
      } else {
        setFailedAttempts((count) => count + 1);
      }
    } catch {
      // The mutation error state keeps the learner on the editor with their answer.
    }
  }, [code, exercise.id, revealedHints, submit]);

  const handlePracticeAgain = useCallback(() => {
    handleReset();
  }, [handleReset]);

  const clearFeedback = useCallback(() => {
    if (result) setResult(null);
    if (!practicing) setPracticing(true);
  }, [practicing, result]);

  const appendLine = useCallback(
    (index: number) => {
      if (orderedIndices.includes(index)) return;
      const next = [...orderedIndices, index];
      setOrderedIndices(next);
      setCode(next.map((lineIndex) => availableLines[lineIndex]).join('\n'));
      clearFeedback();
    },
    [availableLines, clearFeedback, orderedIndices],
  );

  const removeLastLine = useCallback(() => {
    const next = orderedIndices.slice(0, -1);
    setOrderedIndices(next);
    setCode(next.map((lineIndex) => availableLines[lineIndex]).join('\n'));
    clearFeedback();
  }, [availableLines, clearFeedback, orderedIndices]);

  const hints = exercise.hints ?? [];
  const hasMoreHints = revealedHints < hints.length;
  const isSuccess = result?.passed === true;
  const isFailure = result !== null && !result.passed;
  const bonus = result && result.xpAwarded > exercise.xpReward
    ? result.xpAwarded - exercise.xpReward
    : 0;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title={isProgrammingExerciseId(exercise.id) ? 'Code problem' : 'Code exercise'}
        onBack={handleBack}
        backLabel={backLabel}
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
            <Tag label={exercise.language.toUpperCase()} tone="accent" />
            <Tag label={EXERCISE_KIND_LABELS[exercise.kind]} tone="brand" />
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
                    {revealedHints} of {hints.length} shown · solve with none for +{HINT_FREE_BONUS_XP} XP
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
                {isFillBlank ? 'YOUR ANSWER' : isArrange ? 'ARRANGE THE LINES' : 'YOUR SOLUTION'}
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

            {isFillBlank ? (
              <View style={styles.fillBody}>
                <Text variant="monoSm" style={{ color: colors.code.comment }}>
                  {exercise.starterCode}
                </Text>
                <TextInput
                  value={code}
                  onChangeText={(text) => {
                    setCode(text);
                    clearFeedback();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  selectionColor={colors.brandPrimary}
                  accessibilityLabel="Missing word"
                  testID="exercise-answer-input"
                  placeholder="Type the missing word"
                  placeholderTextColor={colors.code.comment}
                  style={[
                    typography.monoSm,
                    NO_OUTLINE,
                    styles.fillInput,
                    { color: colors.code.text, borderColor: colors.border },
                  ]}
                />
              </View>
            ) : isArrange ? (
              <View style={styles.arrangeBody}>
                {orderedIndices.length > 0 ? (
                  <View style={styles.arrangeAnswer} testID="arrange-answer">
                    <Text variant="label" style={{ color: colors.code.muted }}>
                      YOUR ORDER
                    </Text>
                    {orderedIndices.map((lineIndex, position) => (
                      <Text
                        key={`chosen-${lineIndex}`}
                        variant="monoSm"
                        style={{ color: colors.code.text }}>
                        {position + 1}. {availableLines[lineIndex]}
                      </Text>
                    ))}
                    <Button
                      title="Remove last line"
                      variant="outline"
                      size="sm"
                      fullWidth={false}
                      onPress={removeLastLine}
                    />
                  </View>
                ) : (
                  <Text variant="caption" color="textSecondary">
                    Tap a line below to add it to your answer.
                  </Text>
                )}

                <Text variant="label" style={{ color: colors.code.muted }}>
                  AVAILABLE LINES
                </Text>
                {availableLines.map((line, index) =>
                  orderedIndices.includes(index) ? null : (
                    <Pressable
                      key={`line-${index}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Add line ${index + 1}: ${line.trim()}`}
                      testID={`arrange-option-${index}`}
                      onPress={() => appendLine(index)}
                      style={[
                        styles.arrangeOption,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}>
                      <Text variant="monoSm" style={{ color: colors.code.text }}>
                        {line}
                      </Text>
                    </Pressable>
                  ),
                )}
              </View>
            ) : (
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
                    clearFeedback();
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
            )}
          </View>

          <View style={styles.safeNote}>
            <ShieldCheck size={15} color={colors.textSecondary} strokeWidth={1.8} />
            <Text variant="caption" color="textSecondary" style={styles.safeNoteText}>
              {isArrange
                ? 'Safe checks only. Your line order is compared as text and never executed.'
                : 'Safe checks only. Your answer is inspected for the required pieces and is never executed.'}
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

          {canShowSolution && !solutionShown ? (
            <Button
              title="Show solution"
              variant="outline"
              onPress={() => setSolutionShown(true)}
              testID="exercise-show-solution"
            />
          ) : null}

          {solutionShown ? (
            <Card
              tone="secondary"
              padded
              style={styles.solutionCard}
              testID="exercise-solution">
              <Text variant="label" color="textSecondary">
                STATIC ANSWER KEY
              </Text>
              <Text variant="monoSm" style={{ color: colors.code.text }}>
                {exercise.solution}
              </Text>
              <Text variant="caption" color="textSecondary">
                Use it to understand the pattern, then try again from scratch.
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
              {bonus > 0 && revealedHints === 0 ? (
                <Text variant="caption" color="success">
                  No hints used · +{bonus} XP bonus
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
                  title={isProgrammingExerciseId(exercise.id) ? 'Back to programming' : 'Back to module'}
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
                title={isFillBlank || isArrange ? 'Check answer' : 'Run checks'}
                onPress={() => {
                  void handleRun();
                }}
                loading={submit.isPending}
                disabled={code.trim().length === 0}
                icon={<Play size={18} color={colors.onPrimary} strokeWidth={2} />}
                accessibilityHint="Checks the answer by pattern without running it"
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
  fillBody: { gap: 12, padding: 14 },
  fillInput: {
    minHeight: 46,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  arrangeBody: { gap: 8, padding: 14 },
  arrangeAnswer: { gap: 6, padding: 10, borderRadius: 8 },
  arrangeOption: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  safeNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 2 },
  safeNoteText: { flex: 1 },
  resultCard: { gap: 8, borderWidth: 1 },
  resultIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  solutionCard: { gap: 8, borderWidth: 1 },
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
