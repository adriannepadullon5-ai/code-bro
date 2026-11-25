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
import { useProgress } from '@/hooks/use-progress';
import { playerName } from '@/lib/username';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const progress = useProgress();
  const snapshot = progress.data;
  const name = playerName(snapshot?.profile, 'there');
  const firstName = name.split(' ')[0];
  const isFirstTime = (snapshot?.xp ?? 0) === 0 && (snapshot?.lessonsDone ?? 0) === 0;
  const greeting = isFirstTime ? `Welcome, ${firstName}` : `Welcome back, ${firstName}`;
  const continueLesson = snapshot?.continueLesson ?? null;
  const continueModule = snapshot?.continueModule ?? null;
  const lessonNumber = continueLesson
    ? (snapshot?.lessons ?? [])
        .filter((lesson) => lesson.moduleId === continueLesson.moduleId)
        .findIndex((lesson) => lesson.id === continueLesson.id) + 1
    : 0;
  const featuredChallenge = snapshot?.challenges.find((challenge) => !challenge.isSolved) ?? null;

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
            <Text variant="h1">{greeting}</Text>
          </View>
          <Avatar
            initials={snapshot?.profile.initials ?? '?'}
            accessibilityLabel={`${playerName(snapshot?.profile, 'Your')} profile picture`}
          />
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
              <CountUpNumber value={snapshot?.xp ?? 0} testID="home-xp-count" />
              <Text variant="caption" color="textSecondary">
                total XP
              </Text>
            </View>
            <StatTile
              value={`${snapshot?.modulesDone ?? 0}/${snapshot?.modulesTotal ?? 0}`}
              label="modules done"
            />
          </View>

          <AnimatedProgress
            value={snapshot?.pathProgress ?? 0}
            accessibilityLabel="Learning path progress"
          />
          <Text variant="label" color="textSecondary" style={styles.noTracking}>
            Learning path · {Math.round((snapshot?.pathProgress ?? 0) * 100)}% complete
          </Text>

          <StreakWeek days={snapshot?.weekDays ?? []} />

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
          <Text variant="h3">{continueModule?.title ?? 'Your next lesson'}</Text>
          <Text variant="bodySmall" color="textSecondary">
            {continueLesson
              ? `Lesson ${lessonNumber} · ${continueLesson.title}`
              : 'You are all caught up — new lessons are on the way.'}
          </Text>
          <AnimatedProgress
            value={snapshot && snapshot.lessonsTotal > 0 ? snapshot.lessonsDone / snapshot.lessonsTotal : 0}
            accessibilityLabel="Lesson progress"
          />
          <Button
            title="Resume lesson"
            onPress={() =>
              router.push(continueLesson ? `/lesson/${continueLesson.id}` : '/(tabs)/learn')
            }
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
              {featuredChallenge?.title ?? 'Practice lab'}
            </Text>
            <Text variant="caption" color="textSecondary">
              {featuredChallenge
                ? `Challenge · ${featuredChallenge.estimatedMinutes} min · +${featuredChallenge.points} XP`
                : 'New challenges appear every week'}
            </Text>
          </View>
          <ChevronRight size={22} color={colors.textSecondary} strokeWidth={1.8} />
        </Card>

        <SectionHeading
          title="Recommended for you"
          actionLabel="View all"
          onAction={() => router.push('/(tabs)/learn')}
        />

        {(snapshot?.modules ?? []).slice(0, 2).map((module) => (
          <Pressable
            key={module.id}
            accessibilityRole="button"
            accessibilityLabel={`Open ${module.title} module`}
            onPress={() => router.push(`/module/${module.id}`)}
            style={styles.recommendation}>
            <KeyRound size={22} color={colors.textPrimary} strokeWidth={1.8} />
            <View style={styles.recommendationCopy}>
              <Text variant="bodyMedium">{module.title}</Text>
              <Text variant="caption" color="textSecondary">
                {module.lessonCount} lessons · {module.difficulty} ·{' '}
                {Math.round(
                  module.lessonCount > 0 ? (module.completedLessons / module.lessonCount) * 100 : 0,
                )}
                % complete
              </Text>
            </View>
            <ArrowUpRight size={22} color={colors.textSecondary} strokeWidth={1.8} />
          </Pressable>
        ))}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open leaderboard"
          onPress={() => router.push('/leaderboard')}
          style={styles.leaderboardLink}>
          <Text variant="bodySmallMedium" style={{ color: colors.brandPrimary }}>
            Global leaderboard · View ranking →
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
