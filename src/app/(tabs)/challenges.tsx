import { useRouter } from 'expo-router';
import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  Clock3,
  Crosshair,
  ShieldCheck,
  Trophy,
} from 'lucide-react-native';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ChallengeIcon } from '@/components/challenge-icon';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FirstRunGuideCard,
  IconButton,
  LoadingState,
  ProgressBar,
  Screen,
  ScreenHeader,
  SectionHeading,
  Tag,
  Text,
} from '@/components/ui';
import { useFirstRunGuide } from '@/hooks/use-first-run-guide';
import { useProgress } from '@/hooks/use-progress';
import {
  CHALLENGE_CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  featuredChallenge,
} from '@/lib/challenges';
import { useTheme } from '@/theme';
import type { Challenge } from '@/types';

export default function ChallengesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const progress = useProgress();
  const { showCard: showGuideCard, markSeen: markGuideSeen } = useFirstRunGuide();
  const challenges = progress.data?.challenges ?? [];
  const stats = {
    solved: progress.data?.challengesSolved ?? 0,
    total: progress.data?.challengesTotal ?? 0,
    ratio:
      (progress.data?.challengesTotal ?? 0) > 0
        ? (progress.data?.challengesSolved ?? 0) / (progress.data?.challengesTotal ?? 0)
        : 0,
  };
  const featured = featuredChallenge(challenges);
  const others = featured
    ? challenges.filter((challenge) => challenge.id !== featured.id)
    : challenges;

  const header = (
    <ScreenHeader
      title="Practice lab"
      left={
        <View style={[styles.headerIcon, { backgroundColor: colors.surface }]}>
          <ShieldCheck size={22} color={colors.textPrimary} strokeWidth={1.8} />
        </View>
      }
      right={
        <IconButton
          icon={Trophy}
          label="Open leaderboard"
          onPress={() => router.push('/leaderboard')}
        />
      }
    />
  );

  if (progress.isPending) {
    return (
      <Screen edges={['top', 'left', 'right']}>
        {header}
        <LoadingState message="Loading challenges…" />
      </Screen>
    );
  }

  if (progress.isError) {
    return (
      <Screen edges={['top', 'left', 'right']}>
        {header}
        <ErrorState
          title="Couldn't load challenges"
          description="Check your connection and try again."
          onRetry={() => {
            void progress.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'left', 'right']}>
      {header}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={progress.isRefetching}
            onRefresh={() => {
              void progress.refetch();
            }}
            tintColor={colors.brandPrimary}
            colors={[colors.brandPrimary]}
          />
        }
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.intro}>
          <Text variant="h1">Practice makes safer</Text>
          <Text variant="bodySmall" color="textSecondary">
            Build confidence with safe, practical tasks.
          </Text>
        </View>

        {challenges.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No challenges yet"
            description="New challenges appear every week. Start with a lesson to warm up."
            actionLabel="Open learning"
            onAction={() => router.push('/(tabs)/learn')}
          />
        ) : (
          <>
            <FirstRunGuideCard visible={showGuideCard} onOpen={markGuideSeen} />

            <Card tone="surface" padded style={styles.progressCard}>
              <View style={styles.progressRow}>
                <Crosshair size={22} color={colors.textPrimary} strokeWidth={1.8} />
                <Text variant="bodyMedium" style={styles.flex}>
                  Your progress
                </Text>
                <Tag label={`${stats.solved} / ${stats.total}`} />
              </View>
              <ProgressBar
                value={stats.ratio}
                accessibilityLabel={`${stats.solved} of ${stats.total} challenges solved`}
              />
            </Card>

            {featured ? (
              <FeaturedChallenge
                challenge={featured}
                onOpen={() => router.push(`/challenge/${featured.id}`)}
              />
            ) : null}

            {others.length > 0 ? (
              <View style={styles.list}>
                <SectionHeading title="Keep practicing" />
                {others.map((challenge) => (
                  <ChallengeRow
                    key={challenge.id}
                    challenge={challenge}
                    onOpen={() => router.push(`/challenge/${challenge.id}`)}
                  />
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function FeaturedChallenge({
  challenge,
  onOpen,
}: {
  challenge: Challenge;
  onOpen: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Card tone="surface" padded style={styles.featured}>
      <View style={styles.featuredTop}>
        <Tag
          label={`${challenge.isSolved ? 'Solved' : 'Featured'} · ${DIFFICULTY_LABELS[challenge.difficulty]}`}
          tone={challenge.isSolved ? 'success' : 'accent'}
        />
        <Text variant="caption" style={{ color: colors.brandAccent }}>
          +{challenge.points} XP
        </Text>
      </View>
      <Text variant="h3">{challenge.title}</Text>
      <Text variant="bodySmall" color="textSecondary" numberOfLines={2}>
        {challenge.prompt}
      </Text>
      <View style={styles.metaRow}>
        <Clock3 size={16} color={colors.textSecondary} strokeWidth={1.8} />
        <Text variant="caption" color="textSecondary">
          {challenge.estimatedMinutes} min · {CHALLENGE_CATEGORY_LABELS[challenge.category]}
        </Text>
      </View>
      <Button
        title={challenge.isSolved ? 'Review challenge' : 'Start challenge'}
        onPress={onOpen}
        icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        testID="featured-challenge"
      />
    </Card>
  );
}

function ChallengeRow({
  challenge,
  onOpen,
}: {
  challenge: Challenge;
  onOpen: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Card
      tone="surface"
      padded={false}
      onPress={onOpen}
      accessibilityLabel={challenge.isSolved ? `${challenge.title}, solved` : challenge.title}
      testID={`challenge-row-${challenge.id}`}>
      <View style={styles.row}>
        <ChallengeIcon
          category={challenge.category}
          size={22}
          color={challenge.isSolved ? colors.success : colors.textPrimary}
        />
        <View style={styles.rowCopy}>
          <Text variant="bodySmallMedium" numberOfLines={1}>
            {challenge.title}
          </Text>
          {challenge.isSolved ? (
            <Text variant="caption" color="textSecondary" accessibilityLabel="Completed">
              Completed
            </Text>
          ) : null}
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {DIFFICULTY_LABELS[challenge.difficulty]} · {challenge.estimatedMinutes} min · +
            {challenge.points} XP
          </Text>
        </View>
        {challenge.isSolved ? (
          <CircleCheck size={18} color={colors.success} strokeWidth={2} />
        ) : (
          <ChevronRight size={16} color={colors.textSecondary} strokeWidth={1.8} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 12 },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: { gap: 8 },
  progressCard: { gap: 10 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featured: { gap: 10 },
  featuredTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  list: { gap: 10, marginTop: 2 },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowCopy: { flex: 1, gap: 3 },
});
