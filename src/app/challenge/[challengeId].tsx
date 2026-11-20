import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowRight,
  CircleCheck,
  Crosshair,
  Flag,
  Lightbulb,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { BroMascot } from '@/components/brand';
import { ChallengeIcon } from '@/components/challenge-icon';
import { ChallengePayloadView } from '@/components/challenge-payload';
import { LevelUpBanner } from '@/components/level-up-banner';
import { Celebration } from '@/components/motion/celebration';
import { CountUpNumber } from '@/components/motion/count-up';
import {
  Button,
  Card,
  CHALLENGE_GUIDE,
  ErrorState,
  HelpGuide,
  IconButton,
  Input,
  LoadingState,
  Screen,
  ScreenHeader,
  Tag,
  Text,
} from '@/components/ui';
import { useChallenge, useRevealHint, useSubmitAnswer } from '@/hooks/use-challenges';
import { useProgress } from '@/hooks/use-progress';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { challengeAnswerCopy } from '@/lib/challenge-answers';
import {
  CHALLENGE_CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  challengeStats,
  nextUnsolvedChallenge,
} from '@/lib/challenges';
import { useTheme } from '@/theme';
import type { Challenge, ChallengeDetail, ChallengeResult } from '@/types';

export default function ChallengeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ challengeId?: string }>();
  const challengeId = params.challengeId ?? '';
  const query = useChallenge(challengeId);
  const progress = useProgress();

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/challenges');
  }, [router]);

  if (query.isPending) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Challenge" onBack={leave} backLabel="Practice lab" />
        <LoadingState message="Loading challenge…" />
      </Screen>
    );
  }

  if (query.isError || !query.data) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Challenge" onBack={leave} backLabel="Practice lab" />
        <ErrorState
          title="Couldn't load this challenge"
          description="Check your connection and try again."
          onRetry={() => {
            void query.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <ChallengeRunner
      key={query.data.id}
      challenge={query.data}
      catalog={progress.data?.challenges ?? []}
    />
  );
}

function ChallengeRunner({
  challenge,
  catalog,
}: {
  challenge: ChallengeDetail;
  catalog: Challenge[];
}) {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const submit = useSubmitAnswer();
  const reveal = useRevealHint();

  const answerCopy = challengeAnswerCopy(challenge.answerType);
  const isChoice = challenge.answerType !== 'identification';
  const [answer, setAnswer] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [feedback, setFeedback] = useState<ChallengeResult | null>(null);
  const [result, setResult] = useState<ChallengeResult | null>(null);

  const solved = result?.correct === true;
  const alreadySolved = !solved && challenge.isSolved;
  const hints = challenge.hints;
  const revealedHints = hints.filter((hint) => hint.isRevealed);
  const nextHint = hints.find((hint) => !hint.isRevealed) ?? null;

  const leave = useCallback(() => {
    Keyboard.dismiss();
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/challenges');
  }, [router]);

  const handleBack = useCallback(() => {
    const dirty = answer.trim().length > 0 || Boolean(selectedOptionId);
    if (!dirty || solved || alreadySolved || Platform.OS === 'web') {
      leave();
      return true;
    }
    Alert.alert('Leave challenge?', 'Your answer is not submitted yet.', [
      { text: 'Keep trying', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: leave },
    ]);
    return true;
  }, [alreadySolved, answer, leave, selectedOptionId, solved]);

  useHardwareBack(handleBack, isFocused);

  const handleSubmit = useCallback(async () => {
    const value = isChoice ? selectedOptionId : answer.trim();
    if (!value || submit.isPending) return;
    Keyboard.dismiss();
    try {
      const next = await submit.mutateAsync({ challengeId: challenge.id, answer: value });
      setFeedback(next);
      if (next.correct) {
        setResult(next);
      }
    } catch {
      // The mutation error state keeps the learner on the form with their answer.
    }
  }, [answer, challenge.id, isChoice, selectedOptionId, submit]);

  const handleReveal = useCallback(() => {
    if (!nextHint || reveal.isPending) return;
    reveal.mutate({ challengeId: challenge.id, hintId: nextHint.id });
  }, [challenge.id, nextHint, reveal]);

  if (solved && result) {
    return (
      <ChallengeSuccess
        challenge={challenge}
        catalog={catalog}
        result={result}
        onContinue={leave}
        focused={isFocused}
      />
    );
  }

  if (alreadySolved) {
    return (
      <ChallengeSolvedEarlier challenge={challenge} onLeave={leave} />
    );
  }

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Challenge"
        onBack={handleBack}
        backLabel="Practice lab"
        right={<IconButton icon={X} label="Close challenge" onPress={handleBack} />}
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
            <Tag label={DIFFICULTY_LABELS[challenge.difficulty]} tone="accent" />
            <Text variant="caption" style={[styles.xpLabel, { color: colors.brandAccent }]}>
              +{challenge.points} XP
            </Text>
          </View>

          <View style={styles.intro}>
            <Text variant="h1">{challenge.title}</Text>
            <Text variant="bodySmall" color="textSecondary">
              {challenge.prompt}
            </Text>
          </View>

          <HelpGuide testID="challenge-help" steps={CHALLENGE_GUIDE} />

          <ChallengePayloadView payload={challenge.payload} />

          <Card tone="surface" padded style={styles.answerCard}>
            <View style={styles.cardHead}>
              <View style={[styles.iconCircle, { backgroundColor: colors.brandPrimarySoft }]}>
                <Flag size={18} color={colors.brandPrimary} strokeWidth={1.8} />
              </View>
              <View style={styles.cardHeadCopy}>
                <Text variant="subtitle">{answerCopy.title}</Text>
                <Text variant="caption" color="textSecondary">
                  {answerCopy.hint}
                </Text>
              </View>
            </View>
            {isChoice ? (
              <View style={styles.optionList}>
                {challenge.options.map((option) => {
                  const selected = option.id === selectedOptionId;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="radio"
                      accessibilityLabel={`Choose ${option.label}`}
                      accessibilityState={{ selected, disabled: submit.isPending }}
                      disabled={submit.isPending}
                      onPress={() => {
                        setSelectedOptionId(option.id);
                        if (feedback) setFeedback(null);
                      }}
                      style={({ pressed }) => [
                        styles.option,
                        {
                          borderColor: selected ? colors.brandPrimary : colors.border,
                          backgroundColor: selected
                            ? colors.brandPrimarySoft
                            : pressed
                              ? colors.surfaceSecondary
                              : colors.surface,
                        },
                      ]}>
                      <Text
                        variant="bodyMedium"
                        style={{ color: selected ? colors.brandPrimary : colors.textPrimary }}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Input
                label="Answer"
                placeholder="Type the answer you found"
                value={answer}
                onChangeText={(text) => {
                  setAnswer(text);
                  if (feedback) setFeedback(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                returnKeyType="send"
                onSubmitEditing={() => {
                  void handleSubmit();
                }}
                editable={!submit.isPending}
              />
            )}
            {feedback && !feedback.correct ? (
              <View
                style={[
                  styles.feedback,
                  {
                    backgroundColor: feedback.throttled ? colors.warningSoft : colors.dangerSoft,
                  },
                ]}>
                <X
                  size={16}
                  color={feedback.throttled ? colors.warning : colors.danger}
                  strokeWidth={2.4}
                />
                <Text
                  variant="bodySmall"
                  style={[
                    styles.flex,
                    { color: feedback.throttled ? colors.warning : colors.danger },
                  ]}>
                  {feedback.message}
                </Text>
              </View>
            ) : null}
            {submit.isError ? (
              <Text variant="caption" color="danger">
                {submit.error?.message || 'Couldn’t submit your answer. Check your connection and try again.'}
              </Text>
            ) : null}
          </Card>

          {hints.length > 0 ? (
            <Card tone="surface" padded style={styles.hintCard}>
              <View style={styles.cardHead}>
                <View style={[styles.iconCircle, { backgroundColor: colors.warningSoft }]}>
                  <Lightbulb size={18} color={colors.warning} strokeWidth={1.8} />
                </View>
                <View style={styles.cardHeadCopy}>
                  <Text variant="subtitle">Need a hint?</Text>
                  <Text variant="caption" color="textSecondary">
                    {revealedHints.length} of {hints.length} revealed · hints cost XP
                  </Text>
                </View>
              </View>

              {revealedHints.map((hint, index) => (
                <View key={hint.id} style={styles.hintRow}>
                  <Text variant="label" color="textSecondary">
                    {index + 1}
                  </Text>
                  <Text variant="bodySmall" color="textSecondary" style={styles.flex}>
                    {hint.text}
                  </Text>
                </View>
              ))}

              {nextHint ? (
                <Button
                  title={`Reveal hint ${revealedHints.length + 1} · −${nextHint.pointCost} XP`}
                  variant="outline"
                  size="sm"
                  fullWidth={false}
                  onPress={handleReveal}
                  loading={reveal.isPending}
                  icon={<Lightbulb size={16} color={colors.textPrimary} strokeWidth={1.8} />}
                />
              ) : null}

              {reveal.isError ? (
                <Text variant="caption" color="danger">
                  {reveal.error?.message || 'Couldn’t reveal that hint. Check your connection and try again.'}
                </Text>
              ) : null}
            </Card>
          ) : null}

          <View style={styles.footer}>
            <Button
              title={answerCopy.submitLabel}
              onPress={() => {
                void handleSubmit();
              }}
              loading={submit.isPending}
              disabled={isChoice ? !selectedOptionId : answer.trim().length === 0}
              icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
            />
            <Text variant="caption" color="textSecondary" style={styles.caption}>
              Practice environment · All examples are fictional.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function ChallengeSuccess({
  challenge,
  catalog,
  result,
  onContinue,
  focused,
}: {
  challenge: ChallengeDetail;
  catalog: Challenge[];
  result: ChallengeResult;
  onContinue: () => void;
  focused: boolean;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const stats = catalog.length > 0 ? challengeStats(catalog) : null;
  const next = nextUnsolvedChallenge(catalog, challenge.id);

  const practiceAnother = useCallback(() => {
    if (next) {
      router.replace(`/challenge/${next.id}`);
      return;
    }
    router.replace('/(tabs)/challenges');
  }, [next, router]);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Challenge complete"
        onBack={onContinue}
        backLabel="Practice lab"
        right={<IconButton icon={X} label="Close challenge" onPress={onContinue} />}
      />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.emblemWrap}>
          <Celebration active focused={focused} testID="challenge-solved-celebration" />
          <View
            style={[
              styles.emblem,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <ShieldCheck size={48} color={colors.success} strokeWidth={1.6} />
          </View>
          <Tag label={`${CHALLENGE_CATEGORY_LABELS[challenge.category]} · solved`} />
        </View>

        <View style={styles.intro}>
          <View testID="challenge-mascot" style={styles.broRow}>
            <BroMascot size={56} label="Bro the CodeBro mascot" />
            <Text variant="bodySmallMedium" color="textSecondary" style={styles.broLine}>
              Bro says: that was sharp work — try another one.
            </Text>
          </View>
          <Text variant="h1">Challenge solved.</Text>
          <Text variant="bodySmall" color="textSecondary">
            {result.message}
          </Text>
        </View>

        <HelpGuide testID="challenge-help" steps={CHALLENGE_GUIDE} />

        <LevelUpBanner award={result} testID="challenge-level-up" motionActive={focused} />

        <Card tone="surface" padded style={styles.statsCard}>
          <View style={styles.statRow}>
            <View style={styles.stat}>
              <Zap size={20} color={colors.textSecondary} strokeWidth={1.8} />
              <CountUpNumber
                value={result.xpAwarded}
                format={(entry) => `+${entry}`}
                testID="challenge-xp-count"
              />
              <Text variant="caption" color="textSecondary">
                XP earned
              </Text>
            </View>
            <View style={styles.stat}>
              <Crosshair size={20} color={colors.textSecondary} strokeWidth={1.8} />
              <Text variant="mono">
                {stats ? `${stats.solved}/${stats.total}` : '—'}
              </Text>
              <Text variant="caption" color="textSecondary">
                challenges solved
              </Text>
            </View>
          </View>
        </Card>

        {result.explanation ? (
          <Card tone="surface" padded style={styles.explainCard}>
            <Text variant="subtitle">Here&apos;s what gave it away</Text>
            <Text variant="bodySmall" color="textSecondary">
              {result.explanation}
            </Text>
          </Card>
        ) : null}

        <View style={styles.footer}>
          <Button
            title="Continue"
            onPress={onContinue}
            icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
          />
          <Button title="Practice another" variant="outline" onPress={practiceAnother} />
          <Text variant="caption" color="textSecondary" style={styles.caption}>
            Practice environment · All examples are fictional.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

function ChallengeSolvedEarlier({
  challenge,
  onLeave,
}: {
  challenge: ChallengeDetail;
  onLeave: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Challenge"
        onBack={onLeave}
        backLabel="Practice lab"
        right={<IconButton icon={X} label="Close challenge" onPress={onLeave} />}
      />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.emblemWrap}>
          <View
            style={[
              styles.emblem,
              { backgroundColor: colors.successSoft, borderColor: colors.success },
            ]}>
            <CircleCheck size={48} color={colors.success} strokeWidth={1.6} />
          </View>
          <Tag label="Completed" tone="success" />
          <Text variant="bodySmallMedium">Completed — review only</Text>
        </View>

        <View style={styles.intro}>
          <View testID="challenge-mascot-earlier" style={styles.broRow}>
            <BroMascot size={56} label="Bro the CodeBro mascot" />
            <Text variant="bodySmallMedium" color="textSecondary" style={styles.broLine}>
              Bro says: you already cracked this one — enjoy the review.
            </Text>
          </View>
          <Text variant="h1">Completed earlier, no new XP</Text>
          <Text variant="bodySmall" color="textSecondary">
            You earned {challenge.points} XP for this one. The question and explanation stay here
            for review; there is nothing to submit again.
          </Text>
        </View>

        <View style={styles.tagRow}>
          <ChallengeIcon category={challenge.category} size={18} />
          <Text variant="caption" color="textSecondary">
            {CHALLENGE_CATEGORY_LABELS[challenge.category]} ·{' '}
            {DIFFICULTY_LABELS[challenge.difficulty]} · {challenge.estimatedMinutes} min
          </Text>
        </View>

        <HelpGuide testID="challenge-help" steps={CHALLENGE_GUIDE} />

        <ChallengePayloadView payload={challenge.payload} />

        {challenge.explanation ? (
          <Card tone="surface" padded style={styles.explainCard}>
            <Text variant="subtitle">Here&apos;s what gave it away</Text>
            <Text variant="bodySmall" color="textSecondary">
              {challenge.explanation}
            </Text>
          </Card>
        ) : null}

        <View style={styles.footer}>
          <Button
            title="Back to practice lab"
            onPress={onLeave}
            icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
          />
          <Text variant="caption" color="textSecondary" style={styles.caption}>
            Practice environment · All examples are fictional.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 12 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  xpLabel: { marginLeft: 'auto' },
  intro: { gap: 8 },
  broRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  broLine: { flex: 1 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardHeadCopy: { flex: 1, gap: 1 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerCard: { gap: 12 },
  optionList: { gap: 8 },
  option: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 12,
    justifyContent: 'center',
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  hintCard: { gap: 10 },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  emblemWrap: { position: 'relative', alignItems: 'center', gap: 12, paddingVertical: 8 },
  emblem: {
    width: 96,
    height: 96,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsCard: { padding: 16 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stat: { flex: 1, gap: 6 },
  explainCard: { gap: 10 },
  footer: { gap: 10, marginTop: 4 },
  caption: { textAlign: 'center' },
});
