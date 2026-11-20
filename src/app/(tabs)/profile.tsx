import { useRouter } from 'expo-router';
import {
  Award,
  ChevronRight,
  Flame,
  Layers,
  Settings2,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { badgeIcon } from '@/components/badge-icon';
import { AnimatedProgress } from '@/components/motion/animated-progress';
import { BadgePop } from '@/components/motion/badge-pop';
import { CountUpNumber } from '@/components/motion/count-up';
import {
  Avatar,
  Card,
  Divider,
  IconButton,
  Screen,
  ScreenHeader,
  StatTile,
  Tag,
  Text,
} from '@/components/ui';
import { useProgress } from '@/hooks/use-progress';
import { useTheme } from '@/theme';
import { formatXp } from '@/lib/xp';

function MenuRow({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.7 } : null]}>
      <View style={[styles.menuIcon, { backgroundColor: colors.surfaceSecondary }]}>
        <Icon size={18} color={colors.textPrimary} strokeWidth={1.8} />
      </View>
      <Text variant="bodyMedium" style={styles.menuLabel}>
        {label}
      </Text>
      <ChevronRight size={20} color={colors.textSecondary} strokeWidth={1.8} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const progress = useProgress();
  const snapshot = progress.data;
  const profile = snapshot?.profile ?? null;
  const badgeList = snapshot?.badges ?? [];
  const earnedBadges = snapshot?.badgesEarned ?? 0;
  const badgesPending = !snapshot;
  const badgesError = progress.isError;
  const xp = snapshot?.xp ?? 0;
  const intoLevel = snapshot?.xpIntoLevel ?? 0;
  const nextLevelXp = snapshot?.xpToNextLevel ?? snapshot?.xpPerLevel ?? 0;
  const xpPerLevel = snapshot?.xpPerLevel ?? 500;
  const moduleProgress = snapshot?.pathProgress ?? 0;

  return (
    <Screen edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Profile"
        right={
          <IconButton
            icon={Settings2}
            label="Settings"
            onPress={() => router.push('/settings')}
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.identity}>
          <Avatar
            initials={profile?.initials ?? '?'}
            size={64}
            accessibilityLabel="Your avatar"
          />
          <View style={styles.identityCopy}>
            <Text variant="h2">{profile?.displayName ?? 'Student'}</Text>
            <Text variant="caption" color="textSecondary">
              {profile ? `${profile.skillLevel} · Level ${profile.level}` : 'Loading profile'}
            </Text>
          </View>
        </View>

        <Card style={styles.statsCard}>
          <View style={styles.statsRow}>
            <StatTile
              value={String(snapshot?.streakCurrent ?? 0)}
              label="day streak"
              icon={Flame}
              iconColor={colors.warning}
            />
            <View style={styles.stat}>
              <CountUpNumber value={xp} format={formatXp} testID="profile-xp-count" />
              <Text variant="caption" color="textSecondary">
                total XP
              </Text>
            </View>
            <StatTile
              value={String(earnedBadges)}
              label="badges"
              icon={Award}
              iconColor={colors.brandAccent}
            />
          </View>
        </Card>

        <Card style={styles.levelCard}>
          <View style={styles.levelHead}>
            <View style={styles.levelTitle}>
              <Zap size={16} color={colors.brandPrimary} strokeWidth={2} />
              <Text variant="subtitle">Level {profile?.level ?? 1}</Text>
            </View>
            <Text variant="caption" color="textSecondary">
              {nextLevelXp} XP to level {(profile?.level ?? 1) + 1}
            </Text>
          </View>
          <AnimatedProgress
            value={intoLevel / xpPerLevel}
            accessibilityLabel="Progress to the next level"
          />
          <Text variant="caption" color="textSecondary">
            {formatXp(intoLevel)} of {formatXp(xpPerLevel)} XP in this level
          </Text>
        </Card>

        <Card style={styles.modulesCard}>
          <View style={styles.levelHead}>
            <View style={styles.levelTitle}>
              <Layers size={16} color={colors.brandAccent} strokeWidth={2} />
              <Text variant="subtitle">Completed modules</Text>
            </View>
            <Text variant="caption" color="textSecondary">
              {snapshot ? `${snapshot.modulesDone} of ${snapshot.modulesTotal}` : '—'}
            </Text>
          </View>
          <AnimatedProgress
            value={moduleProgress}
            color={colors.brandAccent}
            accessibilityLabel="Completed modules"
          />
          <Text variant="caption" color="textSecondary">
            Finish every lesson in a module to master it.
          </Text>
        </Card>

        <View style={styles.sectionHead}>
          <Text variant="title">Badges</Text>
          <Text variant="caption" color="textSecondary">
            {earnedBadges} of {badgeList.length} earned
          </Text>
        </View>

        {badgesPending ? (
          <Card padded style={styles.badgesLoading}>
            <Text variant="caption" color="textSecondary">
              Loading badges…
            </Text>
          </Card>
        ) : badgesError ? (
          <Card padded style={styles.badgesLoading}>
            <Text variant="caption" color="danger">
              Couldn&apos;t load your badges. Pull to refresh.
            </Text>
          </Card>
        ) : (
          <View style={styles.badgeGrid}>
            {badgeList.map((badge) => {
              const Icon = badgeIcon(badge);
              const earned = Boolean(badge.earnedAt);
              return (
                <Card
                  key={badge.id}
                  tone={earned ? 'brand' : 'surface'}
                  padded
                  style={styles.badgeCard}>
                  <BadgePop earned={earned} testID={`profile-badge-${badge.id}`}>
                    <View
                      style={[
                        styles.badgeIcon,
                        { backgroundColor: earned ? colors.surface : colors.surfaceSecondary },
                      ]}>
                      <Icon
                        size={20}
                        color={earned ? colors.brandPrimary : colors.textTertiary}
                        strokeWidth={1.8}
                      />
                    </View>
                  </BadgePop>
                  <Text variant="bodySmallMedium">{badge.title}</Text>
                  <Text variant="caption" color="textSecondary">
                    {badge.description}
                  </Text>
                  <Tag label={earned ? 'Earned' : 'Locked'} tone={earned ? 'success' : 'neutral'} />
                </Card>
              );
            })}
          </View>
        )}

        <Card padded={false}>
          <MenuRow icon={Trophy} label="Leaderboard" onPress={() => router.push('/leaderboard')} />
          <Divider />
          <MenuRow icon={Flame} label="Learning streak" onPress={() => router.push('/streak')} />
          <Divider />
          <MenuRow icon={Settings2} label="Settings" onPress={() => router.push('/settings')} />
        </Card>

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          CodeBro Academy · Built for beginners
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 16,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  identityCopy: {
    flex: 1,
    gap: 4,
  },
  statsCard: {
    padding: 14,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stat: {
    flex: 1,
    gap: 6,
  },
  levelCard: { gap: 10 },
  modulesCard: { gap: 10 },
  levelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  levelTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  badgesLoading: { alignItems: 'center' },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  badgeCard: {
    width: '48%',
    gap: 6,
  },
  badgeIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
  },
  footer: {
    marginTop: 4,
  },
});
