import { useRouter } from 'expo-router';
import {
  ArrowUpRight,
  ChevronRight,
  Crosshair,
  Flame,
  KeyRound,
  MailWarning,
  Play,
  Settings2,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedProgress } from '@/components/motion/animated-progress';
import { CountUpNumber } from '@/components/motion/count-up';
import {
  Avatar,
  Button,
  Card,
  IconButton,
  Screen,
  ScreenHeader,
  SectionHeading,
  StatTile,
  StreakWeek,
  Tag,
  Text,
} from '@/components/ui';
import { demoStudent, demoWeek } from '@/data/demo';
import { useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const firstName = profile?.displayName.split(' ')[0] ?? 'there';

  return (
    <Screen edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="CodeBro"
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
        <View style={styles.greetingRow}>
          <View style={styles.greeting}>
            <Text variant="bodySmall" color="textSecondary">
              A little safer, every day
            </Text>
            <Text variant="h1">Hey, {firstName} 👋</Text>
          </View>
          <Avatar
            initials={profile?.initials ?? '?'}
            accessibilityLabel={`${profile?.displayName ?? 'Your'} profile picture`}
          />
        </View>

        <Card style={styles.statsCard}>
          <View style={styles.statsRow}>
            <StatTile
              value={String(profile?.streakCurrent ?? 0)}
              label="day streak"
              icon={Flame}
              iconColor={colors.warning}
            />
            <View style={styles.stat}>
              <CountUpNumber value={profile?.xp ?? 0} testID="home-xp-count" />
              <Text variant="caption" color="textSecondary">
                total XP
              </Text>
            </View>
            <StatTile
              value={`${demoStudent.modulesDone}/${demoStudent.modulesTotal}`}
              label="modules done"
            />
          </View>

          <AnimatedProgress
            value={demoStudent.pathProgress}
            accessibilityLabel="Beginner path progress"
          />
          <Text variant="label" color="textSecondary" style={styles.noTracking}>
            Beginner path · {Math.round(demoStudent.pathProgress * 100)}% complete
          </Text>

          <StreakWeek days={demoWeek} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View learning streak"
            onPress={() => router.push('/streak')}
            hitSlop={8}>
            <Text variant="caption" style={{ color: colors.brandPrimary }}>
              Keep your streak alive! · View streak →
            </Text>
          </Pressable>
        </Card>

        <SectionHeading title="Keep your momentum" />

        <Card style={styles.lessonCard}>
          <View style={styles.lessonMeta}>
            <Tag label="Continue learning" />
            <MailWarning size={22} color={colors.textPrimary} strokeWidth={1.8} />
          </View>
          <Text variant="h3">Phishing defense</Text>
          <Text variant="bodySmall" color="textSecondary">
            Lesson 3 · Look beyond the message
          </Text>
          <AnimatedProgress
            value={demoStudent.lessonProgress}
            accessibilityLabel="Lesson progress"
          />
          <Button
            title="Resume lesson"
            onPress={() => router.push('/(tabs)/learn')}
            icon={<Play size={18} color={colors.onPrimary} strokeWidth={2} />}
            style={styles.lessonButton}
          />
        </Card>

        <Card
          onPress={() => router.push('/(tabs)/challenges')}
          accessibilityLabel="Open today's challenge"
          style={styles.dailyCard}>
          <Crosshair size={28} color={colors.brandPrimary} strokeWidth={1.8} />
          <View style={styles.dailyCopy}>
            <Text variant="bodyMedium" style={styles.dailyTitle}>
              Can you spot the phish?
            </Text>
            <Text variant="caption" color="textSecondary">
              Daily challenge · 3 min · +100 XP
            </Text>
          </View>
          <ChevronRight size={22} color={colors.textSecondary} strokeWidth={1.8} />
        </Card>

        <SectionHeading
          title="Recommended for you"
          actionLabel="View all"
          onAction={() => router.push('/(tabs)/learn')}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open strong passwords module"
          onPress={() => router.push('/(tabs)/learn')}
          style={styles.recommendation}>
          <KeyRound size={22} color={colors.textPrimary} strokeWidth={1.8} />
          <View style={styles.recommendationCopy}>
            <Text variant="bodyMedium">Strong passwords</Text>
            <Text variant="caption" color="textSecondary">
              5 lessons · Beginner · 20 min
            </Text>
          </View>
          <ArrowUpRight size={22} color={colors.textSecondary} strokeWidth={1.8} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open leaderboard"
          onPress={() => router.push('/leaderboard')}
          style={styles.leaderboardLink}>
          <Text variant="bodySmallMedium" style={{ color: colors.brandPrimary }}>
            Global leaderboard · You&apos;re #4 →
          </Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 10,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  greeting: {
    flex: 1,
    gap: 3,
  },
  statsCard: {
    padding: 14,
    gap: 10,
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
  noTracking: {
    letterSpacing: 0,
  },
  lessonCard: {
    gap: 10,
  },
  lessonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lessonButton: {
    marginTop: 2,
  },
  dailyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  dailyCopy: {
    flex: 1,
    gap: 4,
  },
  dailyTitle: {},
  recommendation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  recommendationCopy: {
    flex: 1,
    gap: 3,
  },
  leaderboardLink: {
    height: 44,
    justifyContent: 'center',
  },
});
