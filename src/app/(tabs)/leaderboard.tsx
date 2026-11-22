import { useIsFocused, useRouter } from 'expo-router';
import { Check, Lock, Trophy } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { badgeIcon } from '@/components/badge-icon';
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
import { addDaysIso, todayIso } from '@/lib/streak';
import { levelForXp } from '@/lib/xp';
import { radii, spacing, useTheme } from '@/theme';
import type { Leaderboard, LeaderboardEntry } from '@/types';

const TOP_COUNT = 8;

const SCOPES: SegmentedOption<Leaderboard['scope']>[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'all_time', label: 'All-time' },
];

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

export default function LeaderboardScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const [scope, setScope] = useState<Leaderboard['scope']>('weekly');
  const query = useLeaderboard(scope);
  const badges = useBadges();

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/(tabs)/home');
    return true;
  }, [router]);

  useHardwareBack(leave, isFocused);

  const entries = query.data?.entries ?? [];
  const top = entries.slice(0, TOP_COUNT);
  const current = entries.find((entry) => entry.isCurrentUser) ?? null;
  const pinned = current && !top.some((entry) => entry.isCurrentUser) ? current : null;

  // Profile derives its badge total from the full badge list; use the same
  // source so the leaderboard never claims a smaller total than Profile.
  const allBadges = badges.data ?? [];
  const achievements = allBadges.slice(0, 3);
  const earnedCount = allBadges.filter((badge) => Boolean(badge.earnedAt)).length;
  const periodLabel = scope === 'weekly' ? 'Last 7 days' : 'Lifetime XP';

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Leaderboard"
        right={
          <HelpGuide
            testID="leaderboard-help"
            title="How rankings work"
            label="How rankings work"
            steps={LEADERBOARD_GUIDE}
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.intro}>
          <Text variant="h1">Grow stronger together</Text>
          <Text variant="bodySmall" color="textSecondary">
            Global rankings · {scope === 'weekly' ? weeklyWindowLabel() : 'all time'}
          </Text>
        </View>

        <SegmentedControl
          testID="leaderboard-segment"
          options={SCOPES}
          value={scope}
          onChange={setScope}
          accessibilityLabel="Leaderboard period"
        />

        <View style={styles.sectionHead}>
          <Text variant="subtitle">Global student rankings</Text>
          <Text testID="leaderboard-period" variant="caption" color="textSecondary">
            {periodLabel}
          </Text>
        </View>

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
        ) : entries.length === 0 ? (
          <EmptyState
            mascotLine="Finish a lesson or challenge and you'll show up here."
            title="No rankings yet"
            description="Complete a lesson or challenge to appear on the leaderboard."
            actionLabel="Explore lessons"
            onAction={() => router.replace('/(tabs)/learn')}
          />
        ) : (
          <Card padded={false} testID="leaderboard-list" style={styles.list}>
            {entries.every((entry) => entry.xp === 0) ? (
              <Text
                testID="leaderboard-zero-xp"
                variant="captionMedium"
                color="textSecondary"
                align="center"
                style={styles.zeroXp}>
                No XP earned yet this week
              </Text>
            ) : null}
            {top.map((entry, index) => (
              <View key={entry.rank}>
                {index > 0 ? (
                  <View
                    testID={`leaderboard-divider-${entry.rank}`}
                    style={styles.divider}
                  />
                ) : null}
                <RankRow entry={entry} scope={scope} />
              </View>
            ))}
            {pinned ? (
              <>
                <View testID="leaderboard-divider-pinned" style={styles.divider} />
                <Text variant="label" color="textSecondary" style={styles.pinnedLabel}>
                  {`Your position · #${pinned.rank}`}
                </Text>
                <RankRow entry={pinned} scope={scope} />
              </>
            ) : null}
          </Card>
        )}

        <View style={styles.achievements}>
          <View style={styles.sectionHead}>
            <Text variant="subtitle">Your achievements</Text>
            <Text variant="caption" color="textSecondary">
              {`${earnedCount} of ${allBadges.length} earned`}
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
                        <Text
                          variant="caption"
                          color={earned ? 'success' : 'textSecondary'}>
                          {earned ? 'Earned' : 'Locked'}
                        </Text>
                      </View>
                    </Card>
                  );
                })}
              </View>
              <View style={styles.badgeFooter}>
                <Text variant="caption" color="textSecondary">
                  {`Showing ${achievements.length} of ${allBadges.length}`}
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

function RankRow({ entry, scope }: { entry: LeaderboardEntry; scope: Leaderboard['scope'] }) {
  const { colors, radii: themeRadii } = useTheme();
  const tone = rankTone(entry.rank);
  const subtitle = `Level ${levelForXp(entry.xp)} · ${entry.xp.toLocaleString('en-US')} XP ${
    scope === 'weekly' ? 'this week' : 'all time'
  }`;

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
  intro: { gap: spacing.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  list: { overflow: 'hidden' },
  zeroXp: { paddingVertical: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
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
