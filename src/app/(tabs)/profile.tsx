import { useRouter } from 'expo-router';
import {
  Award,
  ChevronRight,
  Flame,
  Layers,
  Pencil,
  Settings2,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { badgeIcon } from '@/components/badge-icon';
import { AnimatedProgress } from '@/components/motion/animated-progress';
import { BadgePop } from '@/components/motion/badge-pop';
import { CountUpNumber } from '@/components/motion/count-up';
import {
  Avatar,
  Button,
  Card,
  Divider,
  IconButton,
  Input,
  Screen,
  ScreenHeader,
  StatTile,
  Tag,
  Text,
} from '@/components/ui';
import { useProgress } from '@/hooks/use-progress';
import { gamificationKeys } from '@/lib/query-keys';
import { isValidUsername, playerName, USERNAME_HINT } from '@/lib/username';
import { formatXp } from '@/lib/xp';
import { getBackend } from '@/services/backend';
import { queryClient } from '@/services/query-client';
import { useAuthStore, useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';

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
  const profile = useProfile() ?? snapshot?.profile ?? null;
  const username = playerName(profile, 'Student');
  const badgeList = snapshot?.badges ?? [];
  const earnedBadges = snapshot?.badgesEarned ?? 0;
  const badgesPending = !snapshot;
  const badgesError = progress.isError;
  const xp = snapshot?.xp ?? 0;
  const intoLevel = snapshot?.xpIntoLevel ?? 0;
  const nextLevelXp = snapshot?.xpToNextLevel ?? snapshot?.xpPerLevel ?? 0;
  const xpPerLevel = snapshot?.xpPerLevel ?? 500;
  const moduleProgress = snapshot?.pathProgress ?? 0;
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [savingUsername, setSavingUsername] = useState(false);

  const startEditingUsername = () => {
    setUsernameDraft(playerName(profile, ''));
    setUsernameError(null);
    setEditingUsername(true);
  };

  const saveUsername = async () => {
    const value = usernameDraft.trim();
    if (!isValidUsername(value)) {
      setUsernameError('Username must be 3 to 20 letters, numbers, _ or -.');
      return;
    }

    setSavingUsername(true);
    try {
      await getBackend().gamification.setNickname(value);
      void queryClient.invalidateQueries({ queryKey: gamificationKeys.all });
      await useAuthStore.getState().refreshProfile();
      setEditingUsername(false);
      setUsernameError(null);
    } catch (error) {
      setUsernameError(error instanceof Error ? error.message : 'Could not save that username.');
    } finally {
      setSavingUsername(false);
    }
  };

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
            <View style={styles.usernameRow}>
              <Text variant="h2" style={styles.username}>
                {username}
              </Text>
              <IconButton
                testID="edit-username"
                icon={Pencil}
                label="Edit username"
                variant="ghost"
                size={32}
                iconSize={16}
                onPress={startEditingUsername}
              />
            </View>
            <Text variant="caption" color="textSecondary">
              {profile ? `${profile.skillLevel} · Level ${profile.level}` : 'Loading profile'}
            </Text>
          </View>
        </View>

        {editingUsername ? (
          <Card padded style={styles.usernameEditor}>
            <Input
              testID="profile-username"
              label="Username"
              value={usernameDraft}
              onChangeText={(value) => {
                setUsernameDraft(value);
                setUsernameError(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              hint={USERNAME_HINT}
              error={usernameError ?? undefined}
            />
            <View style={styles.usernameActions}>
              <Button
                testID="profile-username-save"
                title="Save username"
                size="sm"
                fullWidth={false}
                onPress={() => {
                  void saveUsername();
                }}
                loading={savingUsername}
              />
              <Button
                testID="profile-username-cancel"
                title="Cancel"
                variant="ghost"
                size="sm"
                fullWidth={false}
                onPress={() => {
                  setEditingUsername(false);
                  setUsernameError(null);
                }}
              />
            </View>
          </Card>
        ) : null}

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
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  username: {
    flexShrink: 1,
  },
  usernameEditor: {
    gap: 12,
  },
  usernameActions: {
    flexDirection: 'row',
    gap: 8,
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
