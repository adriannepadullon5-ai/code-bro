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
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';

import { LevelUpBanner } from '@/components/level-up-banner';
import {
  Button,
  Card,
  ErrorState,
  EXERCISE_GUIDE,
  HelpGuide,
  IconButton,
  KeyboardScreen,
  LoadingState,
  NO_OUTLINE,
  Screen,
  ScreenHeader,
  useKeyboardAwareInput,
  Tag,
  Text,
} from '@/components/ui';
import {
  useExercise,
  useRevealExerciseHint,
  useRevealExerciseSolution,
  useSubmitExercise,
} from '@/hooks/use-exercise';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { HINT_FREE_BONUS_XP } from '@/lib/exercise-runner';
import {
  EXERCISE_KIND_LABELS,
  isProgrammingExerciseId,
  languageFromExercise,
  PROGRAMMING_LESSON_REQUIRED_CODE,
  PROGRAMMING_SOLUTION_NOT_READY_CODE,
  programmingLockedMessage,
} from '@/lib/programming';
import { hasBackendErrorCode } from '@/services/backend';
import { useTheme } from '@/theme';
import type { Exercise, ExerciseResult } from '@/types';

export default function ExerciseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ exerciseId?: string }>();
  const exerciseId = params.exerciseId ?? '';
  const exerciseQuery = useExercise(exerciseId);
  const exercise = exerciseQuery.data ?? null;

  const leave = useCallback(() => {
    // Programming problems always return to the Programming home so the
    // language lesson stays the single entry point.
    if (isProgrammingExerciseId(exerciseId)) {
      router.replace('/(tabs)/programming');
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/learn');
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
  const revealHint = useRevealExerciseHint();
  const revealSolution = useRevealExerciseSolution();

  const isProgramming = isProgrammingExerciseId(exercise.id);
  const language = languageFromExercise(exercise);
  const isFillBlank = exercise.kind === 'fill-in-the-blank';
  const isArrange = exercise.kind === 'arrange-code';
  const initialCode = isFillBlank || isArrange ? '' : exercise.starterCode;

  const [code, setCode] = useState(initialCode);
  const [orderedIndices, setOrderedIndices] = useState<number[]>([]);
  // Programming reveal state is owned by the server: its answers/hints are not
  // in the catalog, and the client cannot grant itself the no-hint bonus.
  const [revealedHints, setRevealedHints] = useState(exercise.revealedHintCount ?? 0);
  const [revealedHintTexts, setRevealedHintTexts] = useState<string[]>([]);
  const [solutionText, setSolutionText] = useState(exercise.solution ?? '');
  const [result, setResult] = useState<ExerciseResult | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(exercise.failedAttempts ?? 0);
  // A saved reveal is shown as a button: programming answer text is not in the
  // catalog, so the server RPC has to supply it again on this device.
  const [solutionShown, setSolutionShown] = useState(exercise.solutionRevealed === true);
  const [locked, setLocked] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [practicing, setPracticing] = useState(!exercise.isCompleted);

  const availableLines = useMemo(
    () => exercise.starterCode.split('\n').filter((line) => line.length > 0),
    [exercise.starterCode],
  );

  const completed = exercise.isCompleted && !practicing;
  const passed = result?.passed === true || completed;
  const dirty = code !== initialCode;
  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code]);
  const canShowSolution =
    failedAttempts >= 3 && !passed && !solutionShown && (isProgramming || Boolean(exercise.solution));
  const backLabel = isProgramming ? 'Programming' : 'Module';

  const leave = useCallback(() => {
    Keyboard.dismiss();
    if (isProgramming) {
      router.replace('/(tabs)/programming');
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/learn');
  }, [isProgramming, router]);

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
    setLocked(false);
    setRevealError(null);
    if (!isProgramming) {
      setFailedAttempts(0);
      setSolutionShown(false);
      setRevealedHints(0);
    }
    setPracticing(true);
    Keyboard.dismiss();
  }, [initialCode, isProgramming]);

  /** The server decides when a reveal is allowed; the client only shows it. */
  const reportRevealError = useCallback((error: unknown) => {
    if (hasBackendErrorCode(error, PROGRAMMING_LESSON_REQUIRED_CODE)) {
      setLocked(true);
      setRevealError(null);
      return;
    }
    if (hasBackendErrorCode(error, PROGRAMMING_SOLUTION_NOT_READY_CODE)) {
      setRevealError('Check your answer three times before revealing the solution.');
      return;
    }
    setRevealError("Couldn't reveal that right now. Check your connection and try again.");
  }, []);

  const handleRevealHint = useCallback(async () => {
    if (revealHint.isPending) return;
    setRevealError(null);
    try {
      const hint = await revealHint.mutateAsync(exercise.id);
      setRevealedHintTexts((current) => [...current, hint]);
      setRevealedHints((count) => count + 1);
    } catch (error) {
      reportRevealError(error);
    }
  }, [exercise.id, revealHint, reportRevealError]);

  const handleRevealSolution = useCallback(async () => {
    if (revealSolution.isPending) return;
    setRevealError(null);
    try {
      const answer = await revealSolution.mutateAsync(exercise.id);
      setSolutionText(answer);
      setSolutionShown(true);
    } catch (error) {
      reportRevealError(error);
    }
  }, [exercise.id, reportRevealError, revealSolution]);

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
    } catch (error) {
      // A locked problem is never queued or retried; show the lesson path instead.
      if (hasBackendErrorCode(error, PROGRAMMING_LESSON_REQUIRED_CODE)) setLocked(true);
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

  const hintTotal = exercise.hintCount ?? (exercise.hints ?? []).length;
  const hints = isProgramming ? revealedHintTexts : (exercise.hints ?? []).slice(0, revealedHints);
  const hasMoreHints = revealedHints < hintTotal;
  const isSuccess = result?.passed === true;
  const isFailure = result !== null && !result.passed;
  const bonus = result && result.xpAwarded > exercise.xpReward
    ? result.xpAwarded - exercise.xpReward
    : 0;
  const { ref: fillBlankRef, onFocus: handleFillBlankFocus } =
    useKeyboardAwareInput<TextInputInstance>();
  const { ref: codeRef, onFocus: handleCodeFocus } =
    useKeyboardAwareInput<TextInputInstance>();

  return (
    <KeyboardScreen
      edges={['top', 'left', 'right', 'bottom']}
      header={
        <ScreenHeader
          title={isProgrammingExerciseId(exercise.id) ? 'Code problem' : 'Code exercise'}
          onBack={handleBack}
          backLabel={backLabel}
          right={<IconButton icon={X} label="Close exercise" onPress={handleBack} />}
        />
      }
      contentContainerStyle={styles.content}>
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

          {hintTotal > 0 || revealedHints > 0 ? (
            <Card tone="surface" padded style={styles.hintsCard}>
              <View style={styles.cardHead}>
                <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
                  <Lightbulb size={19} color={colors.warning} strokeWidth={1.8} />
                </View>
                <View style={styles.cardHeadCopy}>
                  <Text variant="title">Need a hint?</Text>
                  <Text variant="caption" color="textSecondary">
                    {`${revealedHints} of ${hintTotal} shown · solve with none for +${HINT_FREE_BONUS_XP} XP`}
                  </Text>
                </View>
              </View>

              {hints.map((hint, index) => (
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
                  loading={isProgramming && revealHint.isPending}
                  testID="exercise-reveal-hint"
                  onPress={() => {
                    if (isProgramming) {
                      void handleRevealHint();
                      return;
                    }
                    setRevealedHints((count) => count + 1);
                  }}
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
                  ref={fillBlankRef}
                  onFocus={handleFillBlankFocus}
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
                  ref={codeRef}
                  onFocus={handleCodeFocus}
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

          {canShowSolution ? (
            <Button
              title="Show solution"
              variant="outline"
              loading={isProgramming && revealSolution.isPending}
              onPress={() => {
                if (isProgramming) {
                  void handleRevealSolution();
                  return;
                }
                setSolutionShown(true);
              }}
              testID="exercise-show-solution"
            />
          ) : null}

          {solutionShown && !solutionText && isProgramming ? (
            <Button
              title="Show revealed solution"
              variant="outline"
              loading={revealSolution.isPending}
              onPress={() => {
                void handleRevealSolution();
              }}
              testID="exercise-show-saved-solution"
            />
          ) : null}

          {solutionShown && solutionText ? (
            <Card
              tone="secondary"
              padded
              style={styles.solutionCard}
              testID="exercise-solution">
              <Text variant="label" color="textSecondary">
                STATIC ANSWER KEY
              </Text>
              <Text variant="monoSm" style={{ color: colors.code.text }}>
                {solutionText}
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

          {locked ? (
            <Card
              tone="surface"
              padded
              style={[
                styles.resultCard,
                { backgroundColor: colors.warningSoft, borderColor: colors.warning },
              ]}
              testID="exercise-locked">
              <Text variant="title" style={{ color: colors.warning }}>
                Finish the lesson first
              </Text>
              <Text variant="bodySmall" color="textSecondary">
                {programmingLockedMessage(language)}
              </Text>
              <Button
                title="Back to lesson"
                variant="outline"
                size="md"
                fullWidth={false}
                onPress={() => {
                  router.replace(
                    language ? `/programming/${language}` : '/(tabs)/programming',
                  );
                }}
                testID="exercise-back-to-lesson"
              />
            </Card>
          ) : null}

          {revealError ? (
            <Card
              tone="surface"
              padded
              style={[
                styles.resultCard,
                { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              ]}
              testID="exercise-reveal-error">
              <Text variant="bodySmall" color="danger">
                {revealError}
              </Text>
            </Card>
          ) : null}

          {submit.isError && !locked ? (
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
                  title={isProgramming ? 'Back to programming' : 'Back to module'}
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
    </KeyboardScreen>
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
