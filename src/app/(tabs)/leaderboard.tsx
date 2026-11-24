/* eslint-disable react-hooks/immutability -- Reanimated shared values are intentionally mutable. */
import { useNetworkState } from 'expo-network';
import { useIsFocused, useRouter } from 'expo-router';
import { Check, Lock, Medal, Trophy } from 'lucide-react-native';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { badgeIcon } from '@/components/badge-icon';
import { useAmbientMotion } from '@/components/motion/use-ambient-motion';
import { BadgePop } from '@/components/motion/badge-pop';
import {
  Avatar,
  Card,
  EmptyState,
  ErrorState,
  HelpGuide,
  LEADERBOARD_GUIDE,
  LoadingState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
  type SegmentedOption,
} from '@/components/ui';
import { useBadges, useLeaderboard } from '@/hooks/use-gamification';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { useProgress } from '@/hooks/use-progress';
import {
  readLastSeenRank,
  writeLastSeenRank,
} from '@/lib/leaderboard-last-seen';
import {
  toLeaderboardView,
  type LeaderboardView,
  type LeaderboardViewEntry,
} from '@/lib/leaderboard-view';
import { addDaysIso, todayIso } from '@/lib/streak';
import { useAuthStore } from '@/store/auth-store';
import { fonts, radii, spacing, useTheme, type Palette } from '@/theme';
import type { Leaderboard } from '@/types';

const TOP_COUNT = 8;

// The only new colours in this screen: rank accents for the podium.
const RANK_COLORS: Record<1 | 2 | 3, string> = {
  1: '#FBBF24',
  2: '#A8B8D8',
  3: '#E07A3F',
};
const PODIUM_HEIGHTS: Record<1 | 2 | 3, number> = { 1: 200, 2: 176, 3: 160 };
const PODIUM_DELAY: Record<1 | 2 | 3, number> = { 1: 200, 2: 0, 3: 100 };
const PODIUM_ORDER: readonly (1 | 2 | 3)[] = [2, 1, 3];

const SCOPES: SegmentedOption<Leaderboard['scope']>[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'all_time', label: 'All-time' },
];

type PodiumRank = 1 | 2 | 3;

type RankTone = {
  background: 'warningSoft' | 'borderStrong' | 'dangerSoft' | 'surfaceMuted';
  foreground: 'warning' | 'textSecondary' | 'danger';
};

function rankTone(rank: number): RankTone {
  if (rank === 1) return { background: 'warningSoft', foreground: 'warning' };
  if (rank === 2) return { background: 'borderStrong', foreground: 'textSecondary' };
  if (rank === 3) return { background: 'dangerSoft', foreground: 'danger' };
  return { background: 'surfaceMuted', foreground: 'textSecondary' };
}

function rankColor(rank: number): string {
  return rank === 1 || rank === 2 || rank === 3 ? RANK_COLORS[rank] : RANK_COLORS[3];
}

function ordinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

function podiumCardStyle(colors: Palette, rank: 1 | 2 | 3): ViewStyle {
  const accent = rankColor(rank);
  return {
    backgroundColor: colors.surface,
    borderColor: accent,
    borderWidth: 1,
    borderRadius: 16,
    height: PODIUM_HEIGHTS[rank],
    shadowColor: accent,
    shadowOpacity: rank === 1 ? 0.3 : 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 6,
  };
}

function monthDay(iso: string): string {
  const [, month, day] = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const index = Number(month) - 1;
  return `${months[index] ?? ''} ${Number(day)}`;
}

function weeklyWindowLabel(): string {
  const today = todayIso();
  const start = addDaysIso(today, -6);
  const startMonth = start.slice(0, 7);
  const endMonth = today.slice(0, 7);
  if (startMonth === endMonth) {
    return `${monthDay(start).split(' ')[0]} ${Number(start.slice(8))}–${Number(today.slice(8))}`;
  }
  return `${monthDay(start)}–${monthDay(today)}`;
}

function windowLabel(view: LeaderboardView | null, scope: Leaderboard['scope']): string {
  if (scope === 'all_time') return 'Lifetime XP';
  if (view?.periodStart && view.periodEnd) {
    return `${monthDay(view.periodStart)}–${monthDay(view.periodEnd)}`;
  }
  return weeklyWindowLabel();
}

function changeCopy(change: number | null): string | null {
  if (change === null || change === 0) return null;
  return change > 0 ? `Up ${change}` : `Down ${Math.abs(change)}`;
}

export default function LeaderboardScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const network = useNetworkState();
  const motion = useAmbientMotion();
  const [scope, setScope] = useState<Leaderboard['scope']>('weekly');
  const query = useLeaderboard(scope);
  const badges = useBadges();
  const progress = useProgress();
  const userId = useAuthStore((state) => state.session?.profile.id ?? null);
  const [lastSeenRank, setLastSeenRank] = useState<number | null>(null);
  const [lastSeenLoaded, setLastSeenLoaded] = useState(false);

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/(tabs)/home');
    return true;
  }, [router]);

  useHardwareBack(leave, isFocused);

  const view = useMemo(
    () => (query.data ? toLeaderboardView(query.data) : null),
    [query.data],
  );

  useEffect(() => {
    let cancelled = false;
    if (!userId) return;
    readLastSeenRank(userId)
      .then((rank) => {
        if (!cancelled) setLastSeenRank(rank);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLastSeenLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const celebration = useMemo(() => {
    if (!view || view.me.rank === null) return null;
    const climbedFromWeek = view.me.rankChange !== null && view.me.rankChange > 0;
    const climbedFromStorage =
      Boolean(userId) && lastSeenLoaded && lastSeenRank !== null && view.me.rank < lastSeenRank;
    if (!climbedFromWeek && !climbedFromStorage) return null;
    const passed = view.entries.find(
      (entry) => !entry.isCurrentUser && entry.rank === view.me.rank! - 1,
    );
    return passed ? `You passed ${passed.displayName}!` : `You climbed to #${view.me.rank}!`;
  }, [view, userId, lastSeenLoaded, lastSeenRank]);

  useEffect(() => {
    if (!view || !userId || !lastSeenLoaded || view.me.rank === null) return;
    void writeLastSeenRank(userId, view.me.rank).catch(() => {});
  }, [view, userId, lastSeenLoaded]);

  // Profile derives its badge total from the same progress snapshot. Fall back
  // to the full badge list when the snapshot is not cached yet.
  const allBadges = badges.data ?? [];
  const achievements = allBadges.slice(0, 3);
  const earnedCount = progress.data?.badgesEarned ?? allBadges.filter((badge) => Boolean(badge.earnedAt)).length;
  const badgeTotal = progress.data?.badgesTotal ?? allBadges.length;

  const top = view?.entries.slice(0, 3) ?? [];
  const rows = view?.entries ?? [];
  const offline = network.isConnected === false;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Leaderboard"
        right={
          <HelpGuide
            testID="leaderboard-help"
            title="How rankings work"
            label="How the leaderboard works"
            triggerLabel="How the leaderboard works"
            iconOnly
            steps={LEADERBOARD_GUIDE}
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        {offline ? (
          <View testID="leaderboard-offline" style={styles.offline}>
            <Text variant="captionMedium" color="warning">
              Offline — showing your last saved rankings
            </Text>
          </View>
        ) : null}

        <View style={styles.intro}>
          <Text variant="h1">Grow stronger together</Text>
          <Text variant="bodySmall" color="textSecondary">
            {`Global rankings · ${windowLabel(view, scope)}`}
          </Text>
        </View>

        <SegmentedControl
          testID="leaderboard-segment"
          options={SCOPES}
          value={scope}
          onChange={setScope}
          accessibilityLabel="Leaderboard period"
        />

        {view && celebration ? (
          <Card
            testID="leaderboard-celebration"
            tone="brand"
            style={[
              styles.celebration,
              {
                borderColor: motion.active && !motion.staticFallback ? colors.brandPrimary : colors.border,
              },
            ]}>
            <Trophy size={18} color={colors.brandPrimary} strokeWidth={2} />
            <Text variant="bodySmallMedium" color="brandPrimary">
              {celebration}
            </Text>
          </Card>
        ) : null}

        {query.isPending ? (
          <LoadingState message="Loading rankings…" />
        ) : query.isError ? (
          <ErrorState
            title="Couldn't load the leaderboard"
            description="Check your connection and try again."
            onRetry={() => {
              void query.refetch();
            }}
          />
        ) : !view || view.entries.length === 0 ? (
          <EmptyState
            mascotLine="No rankings yet"
            title="Be the first to earn XP this week"
            description="Complete a lesson or challenge to appear on the leaderboard."
            actionLabel="Explore lessons"
            onAction={() => router.replace('/(tabs)/learn')}
          />
        ) : (
          <>
            <Hero view={view} />

            <Podium entries={top} />

            <Card padded={false} testID="leaderboard-list" style={styles.list}>
              {view.entries.every((entry) => entry.xp === 0) ? (
                <Text
                  testID="leaderboard-zero-xp"
                  variant="captionMedium"
                  color="textSecondary"
                  align="center"
                  style={styles.zeroXp}>
                  No XP earned yet this week
                </Text>
              ) : null}
              {rows.map((entry, index) => (
                <Fragment key={`${entry.rank}-${entry.displayName}`}>
                  {view.gapBefore.includes(entry.rank) ? (
                    <View testID={`leaderboard-gap-${entry.rank}`} style={styles.gap}>
                      <Text variant="caption" color="textTertiary" align="center">
                        {`Ranks ${previousRank(rows, index) + 1}–${entry.rank - 1}`}
                      </Text>
                    </View>
                  ) : null}
                  {index > 0 ? (
                    <View testID={`leaderboard-divider-${entry.rank}`} style={styles.divider} />
                  ) : null}
                  {index >= TOP_COUNT && entry.isCurrentUser ? (
                    <Text variant="label" color="textSecondary" style={styles.pinnedLabel}>
                      {`Your position · #${entry.rank}`}
                    </Text>
                  ) : null}
                  <RankRow entry={entry} scope={scope} />
                </Fragment>
              ))}
            </Card>
          </>
        )}

        <View style={styles.achievements}>
          <View style={styles.sectionHead}>
            <Text variant="subtitle">Your achievements</Text>
            <Text variant="caption" color="textSecondary">
              {`${earnedCount} of ${badgeTotal} earned`}
            </Text>
          </View>
          {achievements.length > 0 ? (
            <>
              <View style={styles.badgeRow}>
                {achievements.map((badge, index) => {
                  const Icon = badgeIcon(badge);
                  const earned = Boolean(badge.earnedAt);
                  return (
                    <Card
                      key={badge.id}
                      testID={`leaderboard-achievement-${index + 1}`}
                      tone={earned ? 'brand' : 'surface'}
                      padded
                      style={styles.badgeCard}>
                      <View style={styles.badgeTile}>
                        <BadgePop earned={earned} testID={`leaderboard-badge-${badge.id}`}>
                          <View
                            style={[
                              styles.badgeIcon,
                              {
                                backgroundColor: earned ? colors.surface : colors.surfaceSecondary,
                              },
                            ]}>
                            <Icon
                              size={18}
                              color={earned ? colors.brandPrimary : colors.textTertiary}
                              strokeWidth={1.8}
                            />
                          </View>
                        </BadgePop>
                      </View>
                      <Text variant="captionMedium" numberOfLines={2} align="center">
                        {badge.title}
                      </Text>
                      <View style={styles.badgeState}>
                        {earned ? (
                          <Check size={12} color={colors.success} strokeWidth={2.4} />
                        ) : (
                          <Lock size={12} color={colors.textSecondary} strokeWidth={2.2} />
                        )}
                        <Text variant="caption" color={earned ? 'success' : 'textSecondary'}>
                          {earned ? 'Earned' : 'Locked'}
                        </Text>
                      </View>
                    </Card>
                  );
                })}
              </View>
              <View style={styles.badgeFooter}>
                <Text variant="caption" color="textSecondary">
                  {`Showing ${achievements.length} of ${badgeTotal}`}
                </Text>
                <Pressable
                  testID="leaderboard-badges-view-all"
                  accessibilityRole="button"
                  accessibilityLabel="View all achievements"
                  hitSlop={8}
                  onPress={() => router.push('/(tabs)/profile')}>
                  <Text variant="captionMedium" color="brandPrimary">
                    View all
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Progress is personal. Every lesson is a win.
        </Text>
      </ScrollView>
    </Screen>
  );
}

function previousRank(entries: readonly LeaderboardViewEntry[], index: number): number {
  return entries[index - 1]?.rank ?? 0;
}

function Hero({ view }: { view: LeaderboardView }) {
  const { colors } = useTheme();
  const { rank, xp, level, xpToNext, rankChange, visible } = view.me;
  const change = changeCopy(rankChange);
  const nextRank = rank === null ? null : rank - 1;

  return (
    <Card testID="leaderboard-hero" tone="brand" style={styles.hero}>
      <View style={styles.heroTop}>
        <Text variant="captionMedium" color="brandPrimary">
          YOUR POSITION
        </Text>
        {change ? (
          <View style={styles.changePill}>
            <Text variant="captionMedium" color="brandPrimary">
              {`${rankChange! > 0 ? '↑' : '↓'} ${change}`}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="h1" style={{ color: colors.textPrimary }}>
        {rank === null ? '—' : `#${rank}`}
      </Text>
      <Text variant="bodySmallMedium" color="textPrimary">
        {`${xp.toLocaleString('en-US')} XP · Level ${level}`}
      </Text>
      <Text variant="caption" color="textSecondary">
        {rank === null
          ? 'Earn XP to join the ranking'
          : xpToNext !== null && nextRank
            ? `${xpToNext} XP to catch #${nextRank}`
            : 'You hold the top spot — keep going'}
      </Text>
      {!visible ? (
        <Text testID="leaderboard-hidden-notice" variant="caption" color="warning">
          You are hidden from the leaderboard
        </Text>
      ) : null}
    </Card>
  );
}

function Podium({ entries }: { entries: readonly LeaderboardViewEntry[] }) {
  const motion = useAmbientMotion();

  return (
    <View testID="leaderboard-podium" style={styles.podium}>
      {PODIUM_ORDER.map((rank) => {
        const entry = entries.find((candidate) => candidate.rank === rank);
        return entry ? (
          <PodiumCard key={rank} entry={entry} rank={rank} motion={motion} />
        ) : (
          <EmptyPodiumSlot key={rank} rank={rank} />
        );
      })}
    </View>
  );
}

function PodiumCard({
  entry,
  rank,
  motion,
}: {
  entry: LeaderboardViewEntry;
  rank: PodiumRank;
  motion: ReturnType<typeof useAmbientMotion>;
}) {
  const { colors } = useTheme();
  const shouldAnimate = motion.active && !motion.staticFallback;
  const progress = useSharedValue(shouldAnimate ? 0 : 1);

  useEffect(() => {
    if (!shouldAnimate) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(PODIUM_DELAY[rank], withTiming(1, { duration: 300 }));
  }, [progress, rank, shouldAnimate]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 16 }],
  }));

  const accent = rankColor(rank);
  const avatarSize = rank === 1 ? 64 : 52;
  const Icon = rank === 1 ? Trophy : Medal;

  return (
    <Animated.View
      testID={`leaderboard-podium-${rank}`}
      style={[styles.podiumSlot, podiumCardStyle(colors, rank), animatedStyle]}>
      <View style={styles.podiumLabel}>
        <Icon size={14} color={accent} strokeWidth={2.2} />
        <Text
          variant="captionMedium"
          color="textPrimary"
          style={[styles.podiumRankText, { color: accent }]}>
          {ordinal(rank)}
        </Text>
      </View>
      <Avatar
        initials={entry.initials}
        size={avatarSize}
        accessibilityLabel={`${entry.displayName} avatar`}
        style={[styles.podiumAvatar, { borderColor: accent }]}
      />
      <Text
        variant="bodySmallMedium"
        color="textPrimary"
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.podiumName, { fontSize: rank === 1 ? 18 : 16, fontFamily: fonts.bold }]}>
        {entry.displayName}
      </Text>
      <Text variant="bodySmall" color="textSecondary" style={styles.podiumXp}>
        {`${entry.xp.toLocaleString('en-US')} XP`}
      </Text>
    </Animated.View>
  );
}

function EmptyPodiumSlot({ rank }: { rank: PodiumRank }) {
  const { colors } = useTheme();

  return (
    <View
      testID={`leaderboard-podium-${rank}`}
      accessibilityLabel={`${ordinal(rank)} place is still open`}
      style={[
        styles.podiumSlot,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderStyle: 'dashed',
          borderWidth: 1,
          borderRadius: 16,
          height: PODIUM_HEIGHTS[rank],
        },
      ]}>
      <Text
        variant="captionMedium"
        color="textPrimary"
        style={[styles.podiumRankText, { color: rankColor(rank) }]}>
        {ordinal(rank)}
      </Text>
      <Text variant="h3" color="textTertiary" style={styles.emptySlotDash}>
        —
      </Text>
    </View>
  );
}

function RankRow({ entry, scope }: { entry: LeaderboardViewEntry; scope: Leaderboard['scope'] }) {
  const { colors, radii: themeRadii } = useTheme();
  const tone = rankTone(entry.rank);
  const subtitle = `Level ${entry.level} · ${entry.xp.toLocaleString('en-US')} XP ${
    scope === 'weekly' ? 'this week' : 'all time'
  }`;
  const movement = changeCopy(entry.rankChange);

  return (
    <View
      testID={`leaderboard-row-${entry.rank}`}
      accessible
      accessibilityLabel={`Rank ${entry.rank}, ${entry.displayName}${
        entry.isCurrentUser ? ', you' : ''
      }, ${entry.xp} XP`}
      style={[
        styles.row,
        entry.isCurrentUser ? { backgroundColor: colors.brandPrimarySoft } : null,
      ]}>
      {entry.isCurrentUser ? (
        <View
          testID={`leaderboard-row-accent-${entry.rank}`}
          style={[
            styles.accent,
            {
              borderLeftColor: colors.brandPrimary,
              borderTopLeftRadius: themeRadii.xl,
              borderBottomLeftRadius: themeRadii.xl,
            },
          ]}
        />
      ) : null}
      <View testID={`leaderboard-avatar-${entry.rank}`} style={styles.avatarWrap}>
        <Avatar initials={entry.initials} size={40} />
        <View
          testID={`leaderboard-rank-${entry.rank}`}
          style={[
            styles.rankBadge,
            {
              backgroundColor: colors[tone.background],
              borderColor: colors.surface,
            },
          ]}>
          <Text
            testID={`leaderboard-rank-label-${entry.rank}`}
            variant="captionMedium"
            color={tone.foreground}>
            {entry.rank}
          </Text>
        </View>
      </View>
      <View testID={`leaderboard-row-copy-${entry.rank}`} style={styles.rowCopy}>
        <View style={styles.nameLine}>
          {entry.rank === 1 ? (
            <Trophy
              testID={`leaderboard-trophy-${entry.rank}`}
              size={14}
              color={colors.warning}
              strokeWidth={2}
            />
          ) : null}
          <Text
            testID={`leaderboard-row-name-${entry.rank}`}
            variant="bodySmallMedium"
            numberOfLines={1}
            ellipsizeMode="tail"
            style={styles.name}>
            {entry.displayName}
            {entry.isCurrentUser ? ' (you)' : ''}
          </Text>
        </View>
        <Text variant="caption" color="textSecondary" numberOfLines={1} ellipsizeMode="tail">
          {subtitle}
        </Text>
      </View>
      <View testID={`leaderboard-xp-${entry.rank}`} style={styles.xp}>
        {movement ? (
          <Text variant="caption" color={entry.rankChange! > 0 ? 'success' : 'textSecondary'}>
            {`${entry.rankChange! > 0 ? '↑' : '↓'} ${movement}`}
          </Text>
        ) : null}
        <Text
          testID={`leaderboard-xp-value-${entry.rank}`}
          variant="monoMd"
          numberOfLines={1}
          style={{ color: colors.textPrimary, fontVariant: ['tabular-nums'] }}>
          {entry.xp.toLocaleString('en-US')}
        </Text>
        <Text testID={`leaderboard-xp-unit-${entry.rank}`} variant="caption" color="textSecondary">
          XP
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.lg,
    paddingBottom: spacing['3xl'],
    gap: spacing.lg,
  },
  offline: {
    padding: spacing.sm,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  intro: { gap: spacing.sm },
  celebration: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    padding: spacing.md,
  },
  hero: { gap: spacing.xs },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  changePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
  },
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  podiumSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  podiumLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'center',
  },
  podiumRankText: {
    fontSize: 13,
    letterSpacing: 1.04,
    textTransform: 'uppercase',
  },
  podiumAvatar: { borderWidth: 2 },
  podiumName: { maxWidth: '100%', textAlign: 'center' },
  podiumXp: { textAlign: 'center' },
  emptySlotDash: { textAlign: 'center' },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  list: { overflow: 'hidden' },
  zeroXp: { paddingVertical: spacing.md },
  gap: { paddingVertical: spacing.sm, alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 2,
    borderLeftWidth: 2,
  },
  avatarWrap: { width: 40, height: 40, position: 'relative' },
  rankBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flexShrink: 1 },
  rowCopy: { flex: 1, minWidth: 0, gap: 1 },
  xp: { flexShrink: 0, alignItems: 'flex-end', gap: 1 },
  pinnedLabel: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  achievements: { gap: spacing.md },
  badgeRow: { flexDirection: 'row', gap: spacing.sm },
  badgeCard: { flex: 1, gap: spacing.sm, alignItems: 'center', padding: spacing.md },
  badgeTile: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badgeIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeState: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badgeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  footer: { marginTop: spacing.xs },
});
