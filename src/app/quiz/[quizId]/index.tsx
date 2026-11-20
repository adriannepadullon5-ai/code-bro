import {
  ArrowRight,
  Check,
  CircleHelp,
  Code2,
  Lightbulb,
  PenLine,
  ShieldCheck,
  Timer,
  X,
} from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AnimatedFeedback } from '@/components/motion/animated-feedback';
import { AnimatedPressable } from '@/components/motion/animated-pressable';
import {
  Button,
  Card,
  CodeBlock,
  ErrorState,
  HelpGuide,
  QUIZ_GUIDE,
  Input,
  LoadingState,
  ProgressBar,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import {
  buildAnswerList,
  useCheckQuizAnswer,
  useQuiz,
  useQuizAttempt,
  useStartQuizAttempt,
  useSubmitQuizAttempt,
} from '@/hooks/use-quiz';
import { hasAnswer, isQuizExpired, remainingSeconds, type AnswerMap } from '@/lib/quiz';
import { useTheme } from '@/theme';
import type { QuestionType } from '@/types';

const QUESTION_META: Record<QuestionType, { label: string; icon: typeof CircleHelp }> = {
  multiple_choice: { label: 'Multiple choice', icon: CircleHelp },
  true_false: { label: 'True or false', icon: ShieldCheck },
  fill_blank: { label: 'Fill in the blank', icon: PenLine },
  code_output: { label: 'Code output', icon: Code2 },
};

type Feedback = {
  questionId: string;
  correct: boolean;
  explanation: string;
};

function formatCountdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secondsPart = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secondsPart).padStart(2, '0')}`;
}

export default function QuizTakingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ quizId?: string; attemptId?: string }>();
  const quizId = params.quizId ?? '';
  const { colors } = useTheme();

  const startAttempt = useStartQuizAttempt(quizId);
  const startedAttempt = startAttempt.data;
  const cachedAttempt = useQuizAttempt(params.attemptId ?? undefined);
  const attempt = params.attemptId ? cachedAttempt.data : startedAttempt ?? null;

  const quizQuery = useQuiz(quizId);
  const questions = useMemo(() => quizQuery.data?.questions ?? [], [quizQuery.data]);
  const quiz = quizQuery.data?.quiz ?? null;
  const moduleTitle = quizQuery.data?.moduleTitle ?? null;

  const checkAnswer = useCheckQuizAnswer();
  const submitAttempt = useSubmitQuizAttempt();

  const [answers, setAnswers] = useState<AnswerMap>({});
  const answersRef = useRef<AnswerMap>({});
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [expired, setExpired] = useState(false);

  const currentQuestion = questions[questionIndex] ?? null;
  const selectedAnswer = currentQuestion ? answers[currentQuestion.id] ?? null : null;
  const canCheck = Boolean(currentQuestion) && hasAnswer(selectedAnswer);
  const isChecked = Boolean(currentQuestion) && feedback?.questionId === currentQuestion.id;
  const isLastQuestion = questionIndex >= questions.length - 1;

  const finishAttempt = useCallback(async () => {
    if (!attempt) return;
    if (submitAttempt.isPending) return;
    try {
      const result = await submitAttempt.mutateAsync({
        attemptId: attempt.id,
        answers: buildAnswerList(questions, answersRef.current),
      });
      router.replace(`/quiz/${quizId}/results?attemptId=${result.attempt.id}`);
    } catch {
      // Failures keep the learner on the quiz; the mutation state surfaces them.
    }
  }, [attempt, questions, quizId, router, submitAttempt]);

  const finishRef = useRef<() => void>(() => {});
  useEffect(() => {
    finishRef.current = finishAttempt;
  });

  const handleCheck = useCallback(async () => {
    if (!attempt || !currentQuestion) return;
    if (checkAnswer.isPending) return;
    if (!hasAnswer(answersRef.current[currentQuestion.id])) return;

    try {
      const result = await checkAnswer.mutateAsync({
        attemptId: attempt.id,
        questionId: currentQuestion.id,
        answer: (answersRef.current[currentQuestion.id] ?? '') as string | boolean | string[],
      });
      setFeedback({
        questionId: currentQuestion.id,
        correct: result.correct,
        explanation: result.explanation,
      });
    } catch {
      // The learner can retry the check without losing the answer.
    }
  }, [attempt, currentQuestion, checkAnswer]);

  const handleNext = useCallback(() => {
    setFeedback(null);
    setQuestionIndex((index) => index + 1);
  }, []);

  const handleBack = useCallback(() => {
    Alert.alert('Leave quiz?', 'Your progress on this attempt will be lost.', [
      { text: 'Keep answering', style: 'cancel' },
      { text: 'Leave quiz', style: 'destructive', onPress: () => router.replace('/(tabs)/learn') },
    ]);
    return true;
  }, [router]);

  useHardwareBack(handleBack, attempt !== null);

  const timeLimitSeconds = quiz?.timeLimitSeconds ?? null;
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!timeLimitSeconds || !attempt) return;
    const timer = setInterval(() => {
      if (isQuizExpired(timeLimitSeconds, attempt.startedAt, new Date().toISOString())) {
        setExpired(true);
        finishRef.current();
        return;
      }
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLimitSeconds, attempt]);

  // Backgrounding a timed quiz ends the attempt instead of pausing the clock,
  // so the limit cannot be bypassed by leaving the app.
  useEffect(() => {
    if (!timeLimitSeconds || !attempt) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        finishRef.current();
      }
    });
    return () => subscription.remove();
  }, [timeLimitSeconds, attempt]);

  const countdown = useMemo(() => {
    if (!timeLimitSeconds || !attempt) return null;
    const remaining = remainingSeconds(timeLimitSeconds, attempt.startedAt, new Date(nowMs).toISOString());
    return { label: formatCountdown(remaining), urgent: remaining <= 30 };
  }, [timeLimitSeconds, attempt, nowMs]);

  const startAttemptMutate = startAttempt.mutateAsync;
  const freshQuiz = !params.attemptId && !startedAttempt && !startAttempt.isError;
  useEffect(() => {
    if (!freshQuiz || startAttempt.isPending || startAttempt.isSuccess) return;
    void startAttemptMutate();
  }, [freshQuiz, startAttempt, startAttemptMutate]);

  const optionStyle = (selected: boolean): StyleProp<ViewStyle>[] => [
    styles.option,
    ...(selected
      ? [{ borderWidth: 2, borderColor: colors.actionPrimary, backgroundColor: colors.brandPrimarySoft }]
      : []),
  ];
  const radioStyle = (selected: boolean): StyleProp<ViewStyle>[] => [
    styles.radio,
    ...(selected ? [{ borderColor: colors.actionPrimary }] : []),
  ];
  const optionLabelStyle = (selected: boolean) => [
    styles.optionLabel,
    ...(selected ? [styles.optionLabelSelected] : []),
  ];

  const selectAnswer = (questionId: string, value: string | boolean) => {
    if (feedback?.questionId === questionId) return;
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
  };

  if (quizQuery.isPending) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Knowledge check" onBack={handleBack} backLabel="Back" />
        <LoadingState message="Loading quiz…" />
      </Screen>
    );
  }

  if (quizQuery.isError || !quiz) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Knowledge check" onBack={handleBack} backLabel="Back" />
        <ErrorState
          title="Couldn't load this quiz"
          description="Check your connection and try again."
          onRetry={() => {
            void quizQuery.refetch();
          }}
        />
      </Screen>
    );
  }

  if (!attempt) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Knowledge check" onBack={handleBack} backLabel="Back" />
        <LoadingState message="Starting quiz…" />
      </Screen>
    );
  }

  if (!currentQuestion) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Knowledge check" onBack={handleBack} backLabel="Back" />
        <ErrorState
          title="This quiz has no questions yet"
          description="Check back once the content team publishes it."
        />
      </Screen>
    );
  }

  const questionMeta = QUESTION_META[currentQuestion.type];
  const QuestionIcon = questionMeta.icon;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Knowledge check" onBack={handleBack} backLabel="Back" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never">
        <View style={styles.progressRow}>
          <Text variant="label" style={[styles.questionCounter, { color: colors.brandPrimary }]}>
            QUESTION {questionIndex + 1} OF {questions.length}
          </Text>
          {countdown ? (
            <View style={[styles.countdown, countdown.urgent ? { backgroundColor: colors.warningSoft } : null]}>
              <Timer size={14} color={countdown.urgent ? colors.warning : colors.textSecondary} strokeWidth={2} />
              <Text variant="monoMd" style={{ color: countdown.urgent ? colors.warning : colors.textPrimary }}>
                {countdown.label}
              </Text>
            </View>
          ) : null}
          {moduleTitle ? (
            <Text variant="caption" color="textSecondary" style={styles.moduleName} numberOfLines={1}>
              {moduleTitle}
            </Text>
          ) : null}
        </View>
        <ProgressBar
          value={questions.length > 0 ? (questionIndex + 1) / questions.length : 0}
          accessibilityLabel="Quiz progress"
        />

        <HelpGuide testID="quiz-help" steps={QUIZ_GUIDE} />

        {expired ? (
          <Card tone="surface" padded style={styles.expiredCard}>
            <Text variant="bodySmallMedium" style={{ color: colors.warning }}>
              Time is up. Submitting your answers…
            </Text>
          </Card>
        ) : null}

        {currentQuestion.type === 'code_output' && currentQuestion.codeSnippet ? (
          <CodeBlock code={currentQuestion.codeSnippet} language="typescript" caption="Predict the output" />
        ) : null}

        <Card tone="surface" padded style={styles.questionCard} testID={`quiz-question-${currentQuestion.id}`}>
          <View style={styles.questionHead}>
            <View style={[styles.questionIcon, { backgroundColor: colors.brandPrimarySoft }]}>
              <QuestionIcon size={22} color={colors.brandPrimary} strokeWidth={1.8} />
            </View>
            <Text variant="bodySmallMedium" style={[styles.questionType, { color: colors.textSecondary }]}>
              {questionMeta.label}
            </Text>
          </View>
          <Text variant="body" style={styles.questionPrompt}>
            {currentQuestion.prompt}
          </Text>
          {questionIndex === 0 ? (
            <Text variant="bodySmall" color="textSecondary" style={styles.questionHelper}>
              Choose one answer.
            </Text>
          ) : null}
        </Card>

        {currentQuestion.type === 'multiple_choice' && currentQuestion.options ? (
          <View style={styles.options}>
            {currentQuestion.options.map((option) => {
              const isSelected = selectedAnswer === option;
              return (
                <AnimatedPressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityLabel={option}
                  accessibilityState={{ selected: isSelected, disabled: isChecked }}
                  disabled={isChecked}
                  onPress={() => selectAnswer(currentQuestion.id, option)}
                  style={({ pressed }) => [
                    ...optionStyle(isSelected),
                    ...(pressed ? [{ opacity: 0.9 }] : []),
                  ]}>
                  <View style={radioStyle(isSelected)}>
                    {isSelected ? <View style={[styles.radioDot, { backgroundColor: colors.actionPrimary }]} /> : null}
                  </View>
                  <Text variant="body" style={optionLabelStyle(isSelected)}>
                    {option}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        ) : null}

        {currentQuestion.type === 'true_false' ? (
          <View style={styles.options}>
            {[
              { value: true, label: 'True' },
              { value: false, label: 'False' },
            ].map((option) => {
              const isSelected = selectedAnswer === option.value;
              return (
                <AnimatedPressable
                  key={String(option.value)}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: isSelected, disabled: isChecked }}
                  disabled={isChecked}
                  onPress={() => selectAnswer(currentQuestion.id, option.value)}
                  style={({ pressed }) => [
                    ...optionStyle(isSelected),
                    ...(pressed ? [{ opacity: 0.9 }] : []),
                  ]}>
                  <View style={radioStyle(isSelected)}>
                    {isSelected ? <View style={[styles.radioDot, { backgroundColor: colors.actionPrimary }]} /> : null}
                  </View>
                  <Text variant="body" style={optionLabelStyle(isSelected)}>
                    {option.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        ) : null}

        {(currentQuestion.type === 'fill_blank' || currentQuestion.type === 'code_output') && (
          <Input
            value={typeof selectedAnswer === 'string' ? selectedAnswer : ''}
            onChangeText={(text) => setAnswers((previous) => ({ ...previous, [currentQuestion.id]: text }))}
            editable={!isChecked}
            placeholder={currentQuestion.type === 'fill_blank' ? 'Type the missing term' : 'Type the expected output'}
            autoCapitalize="none"
            autoCorrect={false}
            testID={`quiz-answer-input-${currentQuestion.id}`}
          />
        )}

        {feedback && feedback.questionId === currentQuestion.id ? (
          <AnimatedFeedback correct={feedback.correct} testID="quiz-feedback-motion">
            <Card
              tone="surface"
              padded
              style={[
                styles.feedbackCard,
                {
                  backgroundColor: feedback.correct ? colors.successSoft : colors.dangerSoft,
                  borderColor: feedback.correct ? colors.success : colors.danger,
                },
              ]}
              testID="quiz-feedback">
              <View style={styles.feedbackHead}>
                <View style={[styles.feedbackIcon, { backgroundColor: colors.surface }]}>
                  {feedback.correct ? (
                    <Check size={16} color={colors.success} strokeWidth={2.4} />
                  ) : (
                    <X size={16} color={colors.danger} strokeWidth={2.4} />
                  )}
                </View>
                <Text variant="bodySmallMedium" style={{ color: feedback.correct ? colors.success : colors.danger }}>
                  {feedback.correct ? 'Correct' : 'Not quite'}
                </Text>
              </View>
              <View style={styles.explanationRow}>
                <Lightbulb size={16} color={colors.textSecondary} strokeWidth={1.8} />
                <Text variant="bodySmall" color="textSecondary" style={styles.explanationText}>
                  {feedback.explanation}
                </Text>
              </View>
            </Card>
          </AnimatedFeedback>
        ) : null}

        <View style={styles.footer}>
          {isChecked ? (
            <Button
              title={isLastQuestion ? 'See results' : 'Next question'}
              onPress={() => {
                if (isLastQuestion) {
                  void finishAttempt();
                  return;
                }
                handleNext();
              }}
              loading={submitAttempt.isPending}
              icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
              accessibilityHint={
                isLastQuestion ? 'Submits the quiz and opens your results' : 'Moves to the next question'
              }
            />
          ) : (
            <Button
              title="Check answer"
              onPress={() => {
                void handleCheck();
              }}
              disabled={!canCheck}
              loading={checkAnswer.isPending}
              accessibilityHint="Grades this answer and explains the reasoning"
              testID="quiz-check-answer"
            />
          )}
          <Text variant="caption" color="textSecondary" style={styles.caption}>
            Take your time. Learning matters more than speed.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 12 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  questionCounter: { fontSize: 11, letterSpacing: 0.6 },
  moduleName: { marginLeft: 'auto', flexShrink: 1 },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  expiredCard: { gap: 6 },
  questionCard: { gap: 12 },
  questionHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  questionIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  questionType: { fontSize: 13, fontWeight: '500' },
  questionPrompt: { fontWeight: '600' },
  questionHelper: { marginTop: -4 },
  options: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2 },
  radioDot: { position: 'absolute', top: 3, left: 3, width: 14, height: 14, borderRadius: 7 },
  optionLabel: { flex: 1 },
  optionLabelSelected: { fontWeight: '600' },
  feedbackCard: { gap: 8, borderWidth: 1 },
  feedbackHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  feedbackIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  explanationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  explanationText: { flex: 1 },
  footer: { gap: 10, marginTop: 4 },
  caption: { textAlign: 'center' },
});
