import { ArrowRight, CircleCheck, RotateCcw, ScanSearch, X, Zap } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';

import { BroMascot } from '@/components/brand';
import { LevelUpBanner } from '@/components/level-up-banner';
import { Celebration } from '@/components/motion/celebration';
import { CountUpNumber } from '@/components/motion/count-up';
import { useScreenAmbientMotion } from '@/components/motion/use-screen-ambient-motion';
import {
  Button,
  Card,
  ErrorState,
  LoadingState,
  Screen,
  ScreenHeader,
  StatTile,
  Tag,
  Text,
} from '@/components/ui';
import { useQuiz, useQuizResult, useStartQuizAttempt } from '@/hooks/use-quiz';
import { scorePercentage } from '@/lib/quiz';
import { playerName } from '@/lib/username';
import { useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';
import type { QuizAnswer, QuizQuestion } from '@/types';

const RING_SIZE = 128;
const RING_STROKE = 11;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;

function formatAnswer(value: QuizAnswer['answer'] | undefined): string {
  if (value === undefined || value === null) return 'No answer';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : 'No answer';
  return value.trim().length > 0 ? value : 'No answer';
}

function ScoreRing({
  percentage,
  correctCount,
  total,
  passed,
}: {
  percentage: number;
  correctCount: number;
  total: number;
  passed: boolean;
}) {
  const { colors } = useTheme();
  const circumference = 2 * Math.PI * RING_RADIUS;

  return (
    <View style={styles.ringWrap}>
      <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          stroke={colors.border}
          strokeWidth={RING_STROKE}
          fill="none"
        />
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          stroke={passed ? colors.success : colors.danger}
          strokeWidth={RING_STROKE}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percentage / 100)}
          strokeLinecap="round"
          transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text variant="mono" style={styles.ringValue}>{`${percentage}%`}</Text>
        <Text variant="bodySmall" color="textSecondary" style={styles.ringCaption}>
          {`${correctCount} of ${total} correct`}
        </Text>
      </View>
    </View>
  );
}

function AnswerReview({
  questions,
  answers,
  explanations,
  correctByQuestion,
}: {
  questions: QuizQuestion[];
  answers: QuizAnswer[];
  explanations: Record<string, string>;
  correctByQuestion: Record<string, boolean>;
}) {
  const { colors } = useTheme();
  const answerMap = new Map(answers.map((answer) => [answer.questionId, answer.answer]));

  return (
    <View style={styles.reviewList}>
      {questions.map((question, index) => {
        const correct = correctByQuestion[question.id] ?? false;
        return (
          <Card key={question.id} tone="surface" padded style={styles.reviewCard}>
            <View style={styles.reviewHead}>
              <Text variant="label" style={{ color: colors.textTertiary }}>
                QUESTION {index + 1}
              </Text>
              <View style={styles.reviewState}>
                {correct ? (
                  <CircleCheck size={16} color={colors.success} strokeWidth={2} />
                ) : (
                  <X size={16} color={colors.danger} strokeWidth={2.4} />
                )}
                <Text
                  variant="captionMedium"
                  style={{ color: correct ? colors.success : colors.danger }}>
                  {correct ? 'Correct' : 'Incorrect'}
                </Text>
              </View>
            </View>
            <Text variant="bodySmallMedium">{question.prompt}</Text>
            <Text variant="caption" color="textSecondary">
              Your answer: {formatAnswer(answerMap.get(question.id))}
            </Text>
            {explanations[question.id] ? (
              <Text variant="caption" color="textSecondary">
                {explanations[question.id]}
              </Text>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

export default function QuizResultsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ quizId?: string; attemptId?: string }>();
  const quizId = params.quizId ?? '';
  const { colors } = useTheme();
  const { active: motionActive } = useScreenAmbientMotion();

  const quizQuery = useQuiz(quizId);
  const resultQuery = useQuizResult(params.attemptId ?? undefined);
  const result = resultQuery.data;
  const profile = useProfile();
  const startAttempt = useStartQuizAttempt(quizId);

  const [showReview, setShowReview] = useState(false);

  const questions: QuizQuestion[] = result?.questions ?? quizQuery.data?.questions ?? [];
  const attempt = result?.attempt ?? null;
  const passed = attempt?.passed ?? false;
  const xpAwarded = result?.xpAwarded ?? 0;
  const correctCount = result?.correctCount ?? 0;
  const percentage = attempt ? scorePercentage(attempt.score, attempt.maxScore) : 0;
  const displayName = playerName(profile, 'there');

  const handleRetry = useCallback(async () => {
    const newAttempt = await startAttempt.mutateAsync();
    router.replace(`/quiz/${quizId}?attemptId=${newAttempt.id}`);
  }, [quizId, router, startAttempt]);

  if (resultQuery.isPending) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Your results" />
        <LoadingState message="Loading results…" />
      </Screen>
    );
  }

  if (resultQuery.isError || !result || !attempt) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Your results" />
        <ErrorState
          title="Couldn't load these results"
          description="Check your connection and try again."
          onRetry={() => {
            void resultQuery.refetch();
          }}
        />
      </Screen>
    );
  }

  const heading = passed ? `Great instincts, ${displayName}.` : 'Good effort — let’s review the signals.';
  const body = passed
    ? 'You’re getting better at spotting the signs.'
    : 'A few cues didn’t land. Revisit the explanation and try again.';

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Your results" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.headingWrap}>
          {passed ? (
            <Celebration active focused={motionActive} testID="quiz-pass-celebration" />
          ) : null}
          <View testID="results-mascot" style={styles.broRow}>
            <BroMascot size={56} label="Bro the CodeBro mascot" />
            <Text variant="bodySmallMedium" color="textSecondary" style={styles.broLine}>
              {passed
                ? 'Bro says: nice work — keep the momentum going.'
                : 'Bro says: every attempt teaches you something.'}
            </Text>
          </View>
          <Text variant="h1" style={styles.heading}>
            {heading}
          </Text>
          <Text variant="body" color="textSecondary" style={styles.body}>
            {body}
          </Text>
        </View>

      <LevelUpBanner award={result} testID="quiz-level-up" motionActive={motionActive} />

      <Card tone="surface" padded style={styles.scoreCard}>
        <ScoreRing percentage={percentage} correctCount={correctCount} total={questions.length} passed={passed} />
        <Tag
          label={passed ? 'Knowledge check complete' : 'Knowledge check incomplete'}
          tone={passed ? 'success' : 'warning'}
        />
        <Text variant="bodySmallMedium" style={styles.scoreCaption}>
          {correctCount} of {questions.length} correct answers
        </Text>
      </Card>

      <Card tone="surface" padded style={styles.statsCard}>
        <View style={styles.statsRow}>
          <View style={styles.xpStat}>
            <View style={styles.xpValueRow}>
              <CountUpNumber value={xpAwarded} format={(entry) => `+${entry}`} testID="quiz-xp-count" />
              <Zap size={28} color={colors.actionPrimary} strokeWidth={1.8} />
            </View>
            <Text variant="caption" color="textSecondary">
              XP earned
            </Text>
          </View>
          <StatTile
            value={`${correctCount}/${questions.length}`}
            label="correct answers"
            icon={CircleCheck}
            iconColor={colors.success}
          />
        </View>
      </Card>

      {!passed ? (
        <Card tone="surface" padded style={styles.recommendationCard}>
          <View style={styles.recommendationRow}>
            <View style={[styles.recommendationIcon, { backgroundColor: colors.brandPrimarySoft }]}>
              <ScanSearch size={18} color={colors.brandPrimary} strokeWidth={1.8} />
            </View>
            <View style={styles.recommendationCopy}>
              <Text variant="bodySmallMedium">One thing to revisit</Text>
              <Text variant="bodySmall" color="textSecondary">
                Inspect links and domains before ever clicking.
              </Text>
            </View>
          </View>
        </Card>
      ) : null}

      <View style={styles.actions}>
        {passed ? (
          <Button
            title="Continue learning"
            icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
            onPress={() => router.replace('/(tabs)/learn')}
          />
        ) : (
          <Button
            title="Retry"
            icon={<RotateCcw size={18} color={colors.onPrimary} strokeWidth={2} />}
            onPress={() => {
              void handleRetry();
            }}
            loading={startAttempt.isPending}
          />
        )}
        <Button
          title={showReview ? 'Hide answers' : 'Review answers'}
          variant="outline"
          onPress={() => setShowReview((current) => !current)}
          accessibilityHint="Shows each question with your answer and the explanation"
        />
      </View>

      {showReview ? (
        <AnswerReview
          questions={questions}
          answers={attempt.answers}
          explanations={result.explanations}
          correctByQuestion={result.correctByQuestion}
        />
      ) : null}

      <Text variant="micro" color="textTertiary" style={styles.disclaimer}>
        Answers are graded by your secure backend — demo results stay on this device.
      </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 12 },
  headingWrap: { position: 'relative', gap: 6 },
  broRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  broLine: { flex: 1 },
  heading: { fontSize: 28, letterSpacing: -0.3 },
  body: { marginTop: -6 },
  scoreCard: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  scoreCaption: { textAlign: 'center' },
  statsCard: { paddingVertical: 16 },
  statsRow: { flexDirection: 'row', gap: 12 },
  xpStat: { flex: 1, gap: 6 },
  xpValueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  recommendationCard: { gap: 12 },
  recommendationRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  recommendationIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  recommendationCopy: { flex: 1, gap: 2 },
  actions: { gap: 10 },
  reviewList: { gap: 10 },
  reviewCard: { gap: 8 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reviewState: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  disclaimer: { textAlign: 'center', marginTop: 4 },
  ringWrap: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center' },
  ringCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  ringValue: { fontSize: 32, lineHeight: 38 },
  ringCaption: { marginTop: 2 },
});
