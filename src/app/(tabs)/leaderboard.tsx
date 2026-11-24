import { useNetworkState } from 'expo-network';
import { useIsFocused, useRouter } from 'expo-router';
import { Check, Lock, Medal, Trophy } from 'lucide-react-native';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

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
  Text,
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

const SCOPES: readonly { value: Leaderboard['scope']; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'all_time', label: 'All-time' },
];

type PodiumRank = 1 | 2 | 3;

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

function podiumCardStyle(colors: Palette, rank: 1 | 2 | 3, isCurrentUser = false): ViewStyle {
  const accent = isCurrentUser ? colors.brandPrimary : rankColor(rank);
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
          <Text testID="leaderboard-title" variant="h1" style={styles.title}>
            Grow stronger together
          </Text>
          <Text variant="bodySmall" color="textSecondary">
            {`Global rankings · ${windowLabel(view, scope)}`}
          </Text>
        </View>

        <PeriodTabs value={scope} onChange={setScope} />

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
              {rows.map((entry, index) =>
                entry.rank < 4 ? null : (
                  <Fragment key={`${entry.rank}-${entry.displayName}`}>
                    {view.gapBefore.includes(entry.rank) ? (
                      <View testID={`leaderboard-gap-${entry.rank}`} style={styles.gap}>
                        <Text variant="caption" color="textTertiary" align="center">
                          {`Ranks ${previousRank(rows, index) + 1}–${entry.rank - 1}`}
                        </Text>
                      </View>
                    ) : null}
                    {index >= TOP_COUNT && entry.isCurrentUser ? (
                      <Text variant="label" color="textSecondary" style={styles.pinnedLabel}>
                        {`Your position · #${entry.rank}`}
                      </Text>
                    ) : null}
                    <RankRow entry={entry} />
                  </Fragment>
                ),
              )}
              <Svg
                testID="leaderboard-list-fade"
                pointerEvents="none"
                style={styles.listFade}
                preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="leaderboard-list-fade-gradient" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
                    <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#leaderboard-list-fade-gradient)" />
              </Svg>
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
                      style={[
                        styles.badgeCard,
                        { borderRadius: 16 },
                        earned
                          ? {
                              shadowColor: colors.brandPrimary,
                              shadowOpacity: 0.12,
                              shadowOffset: { width: 0, height: 3 },
                              shadowRadius: 10,
                              elevation: 2,
                            }
                          : null,
                      ]}>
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

function PeriodTabs({
  value,
  onChange,
}: {
  value: Leaderboard['scope'];
  onChange: (scope: Leaderboard['scope']) => void;
}) {
  const { colors, radii: themeRadii } = useTheme();

  return (
    <View
      testID="leaderboard-segment"
      accessibilityRole="radiogroup"
      accessibilityLabel="Leaderboard period"
      style={styles.tabs}>
      {SCOPES.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={`leaderboard-segment-${option.value}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={[
              styles.tab,
              {
                backgroundColor: active ? colors.brandPrimary : colors.surface,
                borderColor: active ? colors.brandPrimary : colors.border,
                borderRadius: themeRadii.full,
              },
            ]}>
            <Text
              variant="bodySmallMedium"
              color={active ? 'onPrimary' : 'textSecondary'}
              style={styles.tabLabel}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
      style={[
        styles.podiumSlot,
        podiumCardStyle(colors, rank, entry.isCurrentUser),
        animatedStyle,
      ]}>
      <View style={styles.podiumLabel}>
        <Icon size={14} color={accent} strokeWidth={2.2} />
        <Text
          variant="captionMedium"
          color="textPrimary"
          style={[styles.podiumRankText, { color: accent }]}>
          {ordinal(rank)}
        </Text>
        {entry.isCurrentUser ? <YouPill rank={rank} /> : null}
      </View>
      <View testID={`leaderboard-avatar-${rank}`}>
        <Avatar
          initials={entry.initials}
          size={avatarSize}
          accessibilityLabel={`${entry.displayName} avatar`}
          style={[styles.podiumAvatar, { borderColor: accent }]}
        />
      </View>
      <Text
        testID={`leaderboard-podium-name-${rank}`}
        variant="bodySmallMedium"
        color="textPrimary"
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.podiumName, { fontSize: rank === 1 ? 18 : 16, fontFamily: fonts.bold }]}>
        {entry.displayName}
        {entry.isCurrentUser ? ' (you)' : ''}
      </Text>
      <Text variant="bodySmall" color="textSecondary" style={styles.podiumXp}>
        {`${entry.xp.toLocaleString('en-US')} XP`}
      </Text>
    </Animated.View>
  );
}

function YouPill({ rank }: { rank: number }) {
  const { colors, radii: themeRadii } = useTheme();

  return (
    <View
      testID={`leaderboard-you-pill-${rank}`}
      style={[
        styles.youPill,
        { backgroundColor: colors.brandPrimary, borderRadius: themeRadii.full },
      ]}>
      <Text variant="label" color="onPrimary" style={styles.youPillText}>
        YOU
      </Text>
    </View>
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

function RankRow({ entry }: { entry: LeaderboardViewEntry }) {
  const { colors } = useTheme();

  return (
    <View
      testID={`leaderboard-row-${entry.rank}`}
      accessible
      accessibilityLabel={`Rank ${entry.rank}, ${entry.displayName}${
        entry.isCurrentUser ? ', you' : ''
      }, ${entry.xp} XP`}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        entry.isCurrentUser
          ? {
              backgroundColor: colors.brandPrimarySoft,
              borderColor: colors.brandPrimary,
              shadowColor: colors.brandPrimary,
              shadowOpacity: 0.18,
              shadowOffset: { width: 0, height: 2 },
              shadowRadius: 10,
              elevation: 3,
            }
          : null,
      ]}>
      {entry.isCurrentUser ? (
        <View
          testID={`leaderboard-row-accent-${entry.rank}`}
          style={[
            styles.accent,
            {
              borderLeftColor: colors.brandPrimary,
              borderTopLeftRadius: 12,
              borderBottomLeftRadius: 12,
            },
          ]}
        />
      ) : null}
      <View testID={`leaderboard-rank-${entry.rank}`} style={styles.rankColumn}>
        <Text
          testID={`leaderboard-rank-label-${entry.rank}`}
          variant="bodySmall"
          color="textSecondary">
          {ordinal(entry.rank)}
        </Text>
      </View>
      <View style={styles.nameCell}>
        <Text
          testID={`leaderboard-row-name-${entry.rank}`}
          variant="bodySmallMedium"
          color="textPrimary"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.name, { fontFamily: fonts.semibold }]}>
          {entry.displayName}
          {entry.isCurrentUser ? ' (you)' : ''}
        </Text>
        {entry.isCurrentUser ? <YouPill rank={entry.rank} /> : null}
      </View>
      <View testID={`leaderboard-xp-${entry.rank}`} style={styles.xp}>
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
  title: {
    fontFamily: fonts.bold,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.56,
    lineHeight: 34,
  },
  tabs: { flexDirection: 'row', gap: spacing.sm },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  tabLabel: { textAlign: 'center' },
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
  youPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  youPillText: { fontSize: 10, lineHeight: 12, letterSpacing: 0.04 },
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
  list: { overflow: 'hidden', position: 'relative' },
  listFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 32,
  },
  zeroXp: { paddingVertical: spacing.md },
  gap: { paddingVertical: spacing.sm, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 56,
    paddingHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 2,
    borderLeftWidth: 2,
  },
  rankColumn: { width: 40, alignItems: 'flex-start', justifyContent: 'center' },
  nameCell: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flex: 1, minWidth: 0 },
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
