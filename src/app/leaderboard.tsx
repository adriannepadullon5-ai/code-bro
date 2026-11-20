import { useIsFocused, useRouter } from 'expo-router';
import { Check, Info, Trophy } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { badgeIcon } from '@/components/badge-icon';
import { BadgePop } from '@/components/motion/badge-pop';
import {
  Avatar,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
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
import { useTheme } from '@/theme';
import type { Leaderboard, LeaderboardEntry } from '@/types';

const TOP_COUNT = 8;

const SCOPES: SegmentedOption<Leaderboard['scope']>[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'all_time', label: 'All-time' },
];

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

function handleFor(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function tierFor(rank: number): string {
  if (rank === 1) return 'Champion';
  if (rank <= 3) return 'Contender';
  return 'Learner';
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
  const achievements = (badges.data ?? []).slice(0, 3);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Leaderboard"
        onBack={leave}
        backLabel="Profile"
        right={
          <IconButton
            icon={Info}
            label="How rankings work"
            onPress={() => {
              // Ranking rules are also documented in DECISIONS.md.
            }}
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
          options={SCOPES}
          value={scope}
          onChange={setScope}
          accessibilityLabel="Leaderboard period"
        />

        <View style={styles.sectionHead}>
          <Text variant="subtitle">Global student rankings</Text>
          <Text variant="caption" color="textSecondary">
            {scope === 'weekly' ? 'Last 7 days' : 'Lifetime XP'}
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
            icon={Trophy}
            title="No rankings yet"
            description="Complete a lesson or challenge to appear on the leaderboard."
          />
        ) : (
          <Card padded={false} style={styles.list}>
            {top.map((entry, index) => (
              <View key={`${entry.rank}-${entry.displayName}`}>
                {index > 0 ? (
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                ) : null}
                <RankRow entry={entry} />
              </View>
            ))}
            {pinned ? (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Text variant="label" color="textSecondary" style={styles.pinnedLabel}>
                  Your position
                </Text>
                <RankRow entry={pinned} />
              </>
            ) : null}
          </Card>
        )}

        {achievements.length > 0 ? (
          <View style={styles.achievements}>
            <View style={styles.sectionHead}>
              <Text variant="subtitle">Your achievements</Text>
              <Text variant="caption" color="textSecondary">
                {achievements.filter((badge) => badge.earnedAt).length} of {achievements.length} earned
              </Text>
            </View>
            <View style={styles.badgeRow}>
              {achievements.map((badge) => {
                const Icon = badgeIcon(badge);
                const earned = Boolean(badge.earnedAt);
                return (
                  <Card key={badge.id} tone={earned ? 'brand' : 'surface'} padded style={styles.badgeCard}>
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
                    <Text variant="captionMedium" numberOfLines={2} align="center">
                      {badge.title}
                    </Text>
                    <View style={styles.badgeState}>
                      {earned ? (
                        <Check size={12} color={colors.success} strokeWidth={2.4} />
                      ) : null}
                      <Text variant="label" color={earned ? 'success' : 'textTertiary'}>
                        {earned ? 'Earned' : 'Locked'}
                      </Text>
                    </View>
                  </Card>
                );
              })}
            </View>
          </View>
        ) : null}

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Progress is personal. Every lesson is a win.
        </Text>
      </ScrollView>
    </Screen>
  );
}

function RankRow({ entry }: { entry: LeaderboardEntry }) {
  const { colors } = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={`Rank ${entry.rank}, ${entry.displayName}, ${entry.xp} XP${
        entry.isCurrentUser ? ', you' : ''
      }`}
      style={[
        styles.row,
        entry.isCurrentUser
          ? { backgroundColor: colors.brandPrimarySoft, borderColor: colors.brandPrimary }
          : null,
      ]}>
      <Text variant="mono" color={entry.isCurrentUser ? 'brandPrimary' : 'textSecondary'} style={styles.rank}>
        {entry.rank}
      </Text>
      <Avatar initials={entry.initials} size={34} />
      <View style={styles.rowCopy}>
        <Text variant="bodySmallMedium" numberOfLines={1}>
          {entry.displayName}
          {entry.isCurrentUser ? ' (you)' : ''}
        </Text>
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          @{handleFor(entry.displayName)} · {tierFor(entry.rank)}
        </Text>
      </View>
      <View style={styles.xp}>
        <Text variant="mono">{entry.xp.toLocaleString('en-US')}</Text>
        <Text variant="label" color="textTertiary">
          XP
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 32, gap: 14 },
  intro: { gap: 6 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  list: { overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rank: { width: 22, textAlign: 'center', fontSize: 13 },
  rowCopy: { flex: 1, gap: 1 },
  xp: { alignItems: 'flex-end', gap: 1 },
  pinnedLabel: { paddingHorizontal: 14, paddingTop: 10 },
  achievements: { gap: 10 },
  badgeRow: { flexDirection: 'row', gap: 8 },
  badgeCard: { flex: 1, gap: 8, alignItems: 'center', padding: 12 },
  badgeIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeState: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footer: { marginTop: 4 },
});
