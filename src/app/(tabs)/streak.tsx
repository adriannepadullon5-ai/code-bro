import { useIsFocused, useRouter } from 'expo-router';
import { ArrowRight, Flame, Lock, Target, Trophy } from 'lucide-react-native';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FlamePulse } from '@/components/motion/flame-pulse';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ProgressBar,
  Screen,
  ScreenHeader,
  StreakWeek,
  Tag,
  Text,
} from '@/components/ui';
import { useProgress } from '@/hooks/use-progress';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { buildStreakWeek, nextStreakMilestone, streakMilestones } from '@/lib/streak';
import { useTheme } from '@/theme';
import type { StreakSummary } from '@/types';

export default function StreakScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const progress = useProgress();

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/(tabs)/home');
    return true;
  }, [router]);

  useHardwareBack(leave, isFocused);

  const snapshot = progress.data;
  const week = snapshot
    ? buildStreakWeek(snapshot.activityDays, snapshot.today)
    : null;
  const summary: StreakSummary | null = snapshot
    ? {
        streakCurrent: snapshot.streakCurrent,
        streakLongest: snapshot.streakLongest,
        lastActiveOn: snapshot.profile.lastActiveOn,
        today: snapshot.today,
        weekStart: week!.weekStart,
        weekEnd: week!.weekEnd,
        weekCompleted: snapshot.weekCompleted,
        weekDays: snapshot.weekDays,
        milestones: streakMilestones(snapshot.streakCurrent),
        nextMilestone: nextStreakMilestone(snapshot.streakCurrent),
      }
    : null;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Learning streak" />

      {progress.isPending ? (
        <LoadingState message="Loading your streak…" />
      ) : progress.isError || !summary ? (
        <ErrorState
          title="Couldn't load your streak"
          description="Check your connection and try again."
          onRetry={() => {
            void progress.refetch();
          }}
        />
      ) : summary.streakCurrent === 0 && summary.weekCompleted === 0 ? (
        <View style={styles.emptyWrap}>
          <StreakWeekCard summary={summary} />
          <EmptyState
            mascotLine="Everyone starts somewhere. One short lesson today starts your streak."
            title="Your streak starts today"
            description="Finish one short lesson each day to build a streak. Miss a day and it resets."
            actionLabel="Start a lesson"
            onAction={() => router.replace('/(tabs)/learn')}
          />
        </View>
      ) : (
        <StreakContent summary={summary} onContinue={() => router.replace('/(tabs)/learn')} />
      )}
    </Screen>
  );
}

function StreakWeekCard({ summary }: { summary: StreakSummary }) {
  const todayLabel =
    summary.weekDays.find((day) => day.isToday)?.label ?? summary.weekDays[0]?.label ?? '';

  return (
    <Card padded style={styles.weekCard}>
      <View style={styles.cardHead}>
        <Text variant="subtitle">This week</Text>
        <Text variant="caption" color="textSecondary">
          Mon–Sun
        </Text>
      </View>
      <StreakWeek days={summary.weekDays} circleSize={36} style={styles.weekRow} />
      <Text variant="caption" color="textSecondary">
        ✓ {summary.weekCompleted} of 7 days complete · Today: {todayLabel}
      </Text>
    </Card>
  );
}

function StreakContent({
  summary,
  onContinue,
}: {
  summary: StreakSummary;
  onContinue: () => void;
}) {
  const { colors } = useTheme();
  const earned = summary.milestones.filter((milestone) => milestone.earned);
    const base = earned.length > 0 ? Math.max(...earned.map((entry) => entry.days)) : 0;
    const next = summary.nextMilestone;
    const span = Math.max(1, next - base);
    const progress = Math.min(1, Math.max(0, (summary.streakCurrent - base) / span));
    const remaining = Math.max(0, next - summary.streakCurrent);

    return (
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <Card tone="brand" padded style={styles.hero}>
          <FlamePulse testID="streak-flame">
            <View style={[styles.flame, { backgroundColor: colors.surface }]}>
              <Flame size={30} color={colors.warning} strokeWidth={1.8} />
            </View>
          </FlamePulse>
          <Text variant="h1">{summary.streakCurrent}-day streak</Text>
          <Text variant="subtitle">Keep your streak alive!</Text>
          <Text variant="bodySmall" color="textSecondary">
            A little safer, every day. Your activity today counts.
          </Text>
          <View style={styles.longestRow}>
            <Trophy size={16} color={colors.textSecondary} strokeWidth={1.8} />
            <Text variant="caption" color="textSecondary">
              Longest streak · {summary.streakLongest} {summary.streakLongest === 1 ? 'day' : 'days'}
            </Text>
          </View>
        </Card>

        <StreakWeekCard summary={summary} />

        <View style={styles.sectionHead}>
          <Text variant="title">Milestones</Text>
          <Text variant="caption" color="textSecondary">
            {earned.length} of {summary.milestones.length} earned
          </Text>
        </View>

        <Card padded={false}>
          {summary.milestones.map((milestone, index) => (
            <View key={milestone.days}>
              {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
              <View style={styles.milestoneRow}>
                <View
                  style={[
                    styles.milestoneIcon,
                    {
                      backgroundColor: milestone.earned
                        ? colors.successSoft
                        : colors.surfaceSecondary,
                    },
                  ]}>
                  {milestone.earned ? (
                    <Trophy size={16} color={colors.success} strokeWidth={2} />
                  ) : (
                    <Lock size={16} color={colors.textSecondary} strokeWidth={1.8} />
                  )}
                </View>
                <Text variant="bodyMedium" style={styles.flex}>
                  {milestone.days}-day streak
                </Text>
                <Tag
                  label={milestone.earned ? 'Earned' : 'Locked'}
                  tone={milestone.earned ? 'success' : 'neutral'}
                />
              </View>
            </View>
          ))}
        </Card>

        <Card padded style={styles.goalCard}>
          <View style={styles.cardHead}>
            <View style={styles.goalTitle}>
              <Target size={16} color={colors.brandPrimary} strokeWidth={2} />
              <Text variant="subtitle">Next goal: {next} days</Text>
            </View>
            <Text variant="caption" color="textSecondary">
              {remaining} more {remaining === 1 ? 'day' : 'days'}
            </Text>
          </View>
          <ProgressBar value={progress} accessibilityLabel={`Progress to a ${next}-day streak`} />
          <Text variant="caption" color="textSecondary">
            {remaining > 0
              ? `${remaining} more ${remaining === 1 ? 'day' : 'days'} of activity unlocks this milestone.`
              : 'Every milestone is unlocked. Keep the habit going.'}
          </Text>
        </Card>

        <Button
          title="Continue learning"
          onPress={onContinue}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        />
      </ScrollView>
    );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 14 },
  emptyWrap: {
    flex: 1,
    gap: 14,
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 32,
  },
  hero: { gap: 6, alignItems: 'flex-start' },
  flame: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  longestRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  weekCard: { gap: 14 },
  weekRow: { marginVertical: 2 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  milestoneIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalCard: { gap: 10 },
  goalTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  flex: { flex: 1 },
});
