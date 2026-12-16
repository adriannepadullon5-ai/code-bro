import { Crown, RefreshCw, Trophy } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AdminHeader, AdminMetric, AdminPanel } from '@admin/components/admin';
import {
  Avatar,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Screen,
  SegmentedControl,
  Tag,
  Text,
  type SegmentedOption,
} from '@/components/ui';
import { useLeaderboard } from '@/hooks/use-gamification';
import { leaderboardPodiumColumns, statGridColumns } from '@admin/lib/admin-layout';
import { levelForXp } from '@/lib/xp';
import { useTheme } from '@/theme';
import type { Leaderboard, LeaderboardEntry } from '@/types';

const SCOPES: SegmentedOption<Leaderboard['scope']>[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'all_time', label: 'All-time' },
];

function formatXp(value: number): string {
  return value.toLocaleString('en-US');
}

function periodLabel(scope: Leaderboard['scope']): string {
  return scope === 'weekly' ? 'Last 7 days' : 'Lifetime XP';
}

/** Turns a hex theme colour into a transparent gradient stop. */
function withAlpha(color: string, opacity: number): string {
  const hex = color.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return color;
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

function linearGradient(direction: string, ...stops: string[]): string {
  return `linear-gradient(${direction}, ${stops.join(', ')})`;
}

function accentBarGradient(adminAccent: string, scheme: 'light' | 'dark'): string {
  return linearGradient(
    '90deg',
    withAlpha(adminAccent, scheme === 'dark' ? 0.28 : 0.38),
    withAlpha(adminAccent, scheme === 'dark' ? 0.62 : 0.72),
  );
}

function rankTone(rank: number): 'admin' | 'brand' | 'success' | 'neutral' {
  if (rank === 1) return 'admin';
  if (rank === 2) return 'brand';
  if (rank === 3) return 'success';
  return 'neutral';
}

export default function AdminLeaderboardScreen() {
  const { width } = useWindowDimensions();
  const { colors, scheme } = useTheme();
  const [scope, setScope] = useState<Leaderboard['scope']>('weekly');
  const query = useLeaderboard(scope);
  const entries = useMemo(() => query.data?.entries ?? [], [query.data?.entries]);

  const stats = useMemo(() => {
    const totalXp = entries.reduce((sum, entry) => sum + entry.xp, 0);
    const topThreeXp = entries.slice(0, 3).reduce((sum, entry) => sum + entry.xp, 0);
    return {
      topXp: entries[0]?.xp ?? 0,
      share: totalXp > 0 ? Math.round((topThreeXp / totalXp) * 100) : 0,
    };
  }, [entries]);

  const maxXp = Math.max(1, ...entries.map((entry) => entry.xp));
  const podium = entries.slice(0, 3);
  const ladder = entries.slice(3, 11);
  const podiumWide = leaderboardPodiumColumns(width) === 3;
  const columns = statGridColumns(width);
  const metricBasis = columns === 1 ? '100%' : 160;
  const adminRank = query.data?.currentUserRank;

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title="Leaderboard"
        breadcrumb={['Console', 'Leaderboard']}
        subtitle="Learner standings, sorted by XP"
        right={
          <IconButton
            testID="admin-leaderboard-refresh"
            icon={RefreshCw}
            label="Refresh leaderboard"
            onPress={() => {
              void query.refetch();
            }}
            variant="ghost"
          />
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.metrics}>
          <AdminMetric
            label="Leaders"
            value={String(entries.length)}
            hint="Ranked accounts"
            tone="admin"
            style={{ flexBasis: metricBasis }}
          />
          <AdminMetric
            label="Top XP"
            value={formatXp(stats.topXp)}
            hint={periodLabel(scope)}
            tone="brand"
            style={{ flexBasis: metricBasis }}
          />
          <AdminMetric
            label="Top 3 share"
            value={`${stats.share}%`}
            hint="Of ranked XP"
            tone="success"
            style={{ flexBasis: metricBasis }}
          />
          <AdminMetric
            label="Admin rank"
            value={adminRank ? `#${adminRank}` : '—'}
            hint="Signed-in account"
            tone="warning"
            style={{ flexBasis: metricBasis }}
          />
        </View>

        <View style={styles.scopeRow}>
          <SegmentedControl
            testID="admin-leaderboard-scope"
            options={SCOPES}
            value={scope}
            onChange={setScope}
            accessibilityLabel="Leaderboard period"
          />
          <Text variant="caption" color="textSecondary" maxFontSizeMultiplier={2}>
            {periodLabel(scope)}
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
            description="Learner XP will appear here as lessons and challenges are completed."
          />
        ) : (
          <>
            <AdminPanel
              title="Podium"
              subtitle="Top three learners"
              action={<Tag label="RANKED" tone="brand" />}>
              <View style={[styles.podium, podiumWide ? styles.podiumWide : styles.podiumStack]}>
                {podium.map((entry, index) => (
                  <PodiumCard
                    key={entry.rank}
                    entry={entry}
                    maxXp={maxXp}
                    scheme={scheme}
                    champion={index === 0}
                    wide={podiumWide}
                  />
                ))}
              </View>
            </AdminPanel>

            <AdminPanel
              title="Rank ladder"
              subtitle="Positions four through ten"
              action={<Tag label={`${ladder.length} SHOWN`} tone="neutral" />}>
              {ladder.length === 0 ? (
                <EmptyState
                  icon={Trophy}
                  title="No more ranked learners"
                  description="The podium is the full leaderboard for this period."
                />
              ) : (
                ladder.map((entry, index) => (
                  <View key={entry.rank}>
                    {index > 0 ? (
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    ) : null}
                    <LadderRow entry={entry} maxXp={maxXp} />
                  </View>
                ))
              )}
            </AdminPanel>
          </>
        )}

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Bars show XP relative to the current leader. Rankings are read-only in the console.
        </Text>
      </ScrollView>
    </Screen>
  );
}

function PodiumCard({
  entry,
  maxXp,
  champion,
  scheme,
  wide,
}: {
  entry: LeaderboardEntry;
  maxXp: number;
  champion: boolean;
  scheme: 'light' | 'dark';
  wide: boolean;
}) {
  const { colors, radii } = useTheme();
  const championText = scheme === 'dark' ? colors.textPrimary : colors.onPrimary;
  const foreground = champion ? championText : colors.textPrimary;
  const muted = champion ? withAlpha(championText, 0.82) : colors.textSecondary;
  const cardGradient = champion
    ? scheme === 'dark'
      ? linearGradient('135deg', colors.background, colors.surface)
      : linearGradient('135deg', colors.surface, colors.backgroundElevated)
    : linearGradient(
        '135deg',
        colors.surfaceSecondary,
        withAlpha(colors.adminAccent, scheme === 'dark' ? 0.1 : 0.08),
      );
  const cardBackground =
    champion === false
      ? colors.surfaceSecondary
      : scheme === 'dark'
        ? colors.background
        : colors.surface;
  const cardBorder = champion
    ? withAlpha(colors.adminAccent, scheme === 'dark' ? 0.45 : 0.6)
    : colors.border;
  const barTrack = champion ? withAlpha(championText, 0.22) : colors.border;
  const barFill = champion ? withAlpha(championText, 0.88) : null;
  const progress = Math.max(6, Math.round((entry.xp / maxXp) * 100));

  return (
    <View
      testID={`admin-leaderboard-podium-${entry.rank}`}
      accessible
      accessibilityLabel={`Rank ${entry.rank}, ${entry.displayName}, ${entry.xp} XP`}
      style={[
        styles.podiumCard,
        wide ? styles.podiumCardWide : styles.podiumCardStack,
        champion ? styles.podiumChampion : null,
        {
          backgroundColor: cardBackground,
          backgroundImage: cardGradient,
          borderColor: cardBorder,
          borderRadius: radii.lg,
        },
      ]}>
      <View style={styles.podiumTop}>
        <View
          testID={`admin-leaderboard-medal-${entry.rank}`}
          style={[
            styles.medal,
            {
              borderColor: champion ? withAlpha(championText, 0.72) : withAlpha(colors.adminAccent, 0.55),
              backgroundColor: champion ? withAlpha(championText, 0.16) : colors.surface,
            },
          ]}>
          {champion ? (
            <Crown size={16} color={championText} strokeWidth={2.2} />
          ) : null}
          <Text
            variant="captionMedium"
            maxFontSizeMultiplier={2}
            style={[styles.medalLabel, { color: champion ? championText : colors.adminAccent }]}>
            {entry.rank}
          </Text>
        </View>
        {entry.isCurrentUser ? (
          <Tag label="YOU" tone={champion ? 'neutral' : 'brand'} />
        ) : null}
      </View>

      <View style={styles.podiumBody}>
        <Avatar
          initials={entry.initials}
          size={44}
          accessibilityLabel={`${entry.displayName} avatar`}
          style={[
            styles.podiumAvatar,
            champion
              ? { borderColor: withAlpha(championText, 0.7) }
              : { borderColor: withAlpha(colors.adminAccent, 0.5) },
          ]}
        />
        <Text
          variant="bodySmallMedium"
          numberOfLines={1}
          ellipsizeMode="tail"
          maxFontSizeMultiplier={2}
          style={[styles.podiumName, { color: foreground }]}>
          {entry.displayName}
        </Text>
        <Text variant="caption" maxFontSizeMultiplier={2} style={{ color: muted }}>
          {`Level ${levelForXp(entry.xp)}`}
        </Text>
        <Text
          testID={`admin-leaderboard-podium-xp-${entry.rank}`}
          variant="monoMd"
          maxFontSizeMultiplier={2}
          style={[styles.podiumXp, { color: foreground }]}>
          {formatXp(entry.xp)}
        </Text>
        <Text variant="caption" maxFontSizeMultiplier={2} style={{ color: muted }}>
          XP
        </Text>
      </View>

      <View
        importantForAccessibility="no-hide-descendants"
        style={[styles.barTrack, { backgroundColor: barTrack }]}>
        <View
          style={[
            styles.barFill,
            barFill
              ? { backgroundColor: barFill }
              : { backgroundImage: accentBarGradient(colors.adminAccent, scheme) },
            { width: `${progress}%` },
          ]}
        />
      </View>
    </View>
  );
}

function LadderRow({ entry, maxXp }: { entry: LeaderboardEntry; maxXp: number }) {
  const { colors, radii, scheme } = useTheme();
  const tone = rankTone(entry.rank);
  const progress = Math.max(4, Math.round((entry.xp / maxXp) * 100));

  return (
    <View
      testID={`admin-leaderboard-row-${entry.rank}`}
      accessible
      accessibilityLabel={`Rank ${entry.rank}, ${entry.displayName}, ${entry.xp} XP`}
      style={styles.ladderRow}>
      <View
        testID={`admin-leaderboard-rank-${entry.rank}`}
        style={[styles.rankTile, { backgroundColor: colors.surfaceSecondary, borderRadius: radii.sm }]}>
        <Text variant="captionMedium" maxFontSizeMultiplier={2}>
          {entry.rank}
        </Text>
      </View>
      <Avatar initials={entry.initials} size={36} />
      <View style={styles.ladderCopy}>
        <View style={styles.ladderNameRow}>
          <Text
            variant="bodySmallMedium"
            numberOfLines={1}
            ellipsizeMode="tail"
            maxFontSizeMultiplier={2}
            style={styles.ladderName}>
            {entry.displayName}
          </Text>
          {entry.isCurrentUser ? <Tag label="YOU" tone="brand" /> : null}
        </View>
        <Text variant="caption" color="textSecondary" numberOfLines={1} maxFontSizeMultiplier={2}>
          {`Level ${levelForXp(entry.xp)} · ${tone === 'neutral' ? 'Ranked learner' : `${tone} tier`}`}
        </Text>
        <View
          importantForAccessibility="no-hide-descendants"
          style={[styles.barTrack, styles.ladderBar, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.barFill,
              {
                backgroundImage: accentBarGradient(colors.adminAccent, scheme),
                width: `${progress}%`,
              },
            ]}
          />
        </View>
      </View>
      <View style={styles.ladderXp}>
        <Text variant="monoMd" maxFontSizeMultiplier={2}>
          {formatXp(entry.xp)}
        </Text>
        <Text variant="caption" color="textSecondary" maxFontSizeMultiplier={2}>
          XP
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  scrollContent: { paddingTop: 14, paddingBottom: 32, gap: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  scopeRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  podium: { paddingHorizontal: 14, paddingVertical: 14 },
  podiumStack: { gap: 10 },
  podiumWide: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  podiumCard: {
    minWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  podiumCardStack: { width: '100%' },
  podiumCardWide: { flex: 1 },
  podiumChampion: { minHeight: 196 },
  podiumTop: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  medal: {
    minWidth: 32,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 16,
  },
  medalLabel: {
    lineHeight: 16,
    includeFontPadding: false,
  },
  podiumBody: { alignItems: 'flex-start', gap: 2, paddingTop: 8, paddingBottom: 10 },
  podiumAvatar: { borderWidth: 2, marginBottom: 6 },
  podiumName: { maxWidth: '100%' },
  podiumXp: { marginTop: 4 },
  barTrack: {
    height: 6,
    overflow: 'hidden',
    borderRadius: 3,
  },
  barFill: { height: '100%', borderRadius: 3 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  ladderRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  rankTile: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ladderCopy: { flex: 1, minWidth: 0, gap: 2 },
  ladderNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ladderName: { flexShrink: 1 },
  ladderBar: { marginTop: 2 },
  ladderXp: { minWidth: 56, alignItems: 'flex-end', gap: 1 },
  footer: { marginTop: 2 },
});
