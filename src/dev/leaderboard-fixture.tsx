import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { radii, spacing, useTheme } from '@/theme';

/** Static overview states for visual QA and screenshot captures. */
export default function LeaderboardFixture() {
  const { colors } = useTheme();

  return (
    <View testID="leaderboard-fixture" style={styles.content}>
      <Text variant="title">Leaderboard states</Text>

      <Card testID="leaderboard-fixture-jump" style={styles.card}>
        <Text variant="captionMedium" color="brandPrimary">
          Rank jump
        </Text>
        <Text variant="h2">#2</Text>
        <Text variant="bodySmall" color="textPrimary">
          320 XP · Up 1 · 180 XP to catch #1
        </Text>
        <View style={[styles.banner, { borderColor: colors.brandPrimary }]}>
          <Text variant="bodySmallMedium" color="brandPrimary">
            You passed kianpanuayan!
          </Text>
        </View>
      </Card>

      <Card testID="leaderboard-fixture-hidden" style={styles.card}>
        <Text variant="captionMedium" color="brandPrimary">
          Hidden learner
        </Text>
        <Text variant="h2">#4</Text>
        <Text variant="caption" color="warning">
          You are hidden from the leaderboard
        </Text>
      </Card>

      <Card testID="leaderboard-fixture-empty" style={styles.card}>
        <Text variant="captionMedium" color="brandPrimary">
          Zero-XP week
        </Text>
        <Text variant="bodySmall" color="textPrimary">
          Be the first to earn XP this week
        </Text>
      </Card>

      <View style={styles.podium}>
        <View style={[styles.podiumSlot, { backgroundColor: colors.warningSoft }]}>
          <Text variant="label" color="warning">
            #1
          </Text>
        </View>
        <View style={[styles.podiumSlot, { backgroundColor: colors.borderStrong }]}>
          <Text variant="label" color="textSecondary">
            #2
          </Text>
        </View>
        <View style={[styles.podiumSlot, { backgroundColor: colors.dangerSoft }]}>
          <Text variant="label" color="danger">
            #3
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  card: { gap: spacing.xs },
  banner: { borderWidth: 1, borderRadius: radii.md, padding: spacing.sm },
  podium: { flexDirection: 'row', gap: spacing.sm },
  podiumSlot: { flex: 1, alignItems: 'center', borderRadius: radii.md, padding: spacing.md },
});
