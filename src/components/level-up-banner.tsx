import { Sparkles, TrendingUp } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Celebration } from '@/components/motion/celebration';
import { useTheme } from '@/theme';
import type { XpAward } from '@/types';

import { Card, Text } from './ui';

export type LevelUpBannerProps = {
  award: Pick<XpAward, 'level' | 'previousLevel' | 'leveledUp'> | null | undefined;
  testID?: string;
  /** False when the hosting screen is not focused, to pause its celebration. */
  motionActive?: boolean;
};

/**
 * Shared celebration shown on every screen that can award XP. It renders
 * nothing unless the backend reported a real level change, so screens can drop
 * it in unconditionally.
 */
export function LevelUpBanner({ award, testID, motionActive = true }: LevelUpBannerProps) {
  const { colors } = useTheme();

  if (!award?.leveledUp) return null;

  return (
    <View style={styles.wrap} accessibilityLabel={`Level ${award.level} unlocked`}>
      <Card
        tone="surface"
        padded
        style={[styles.card, { borderColor: colors.brandPrimary }]}
        testID={testID}
        accessibilityLabel={`Level ${award.level} unlocked`}>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: colors.brandPrimarySoft }]}>
            <Sparkles size={20} color={colors.brandPrimary} strokeWidth={1.8} />
          </View>
          <View style={styles.copy}>
            <Text variant="subtitle">Level {award.level} unlocked</Text>
            <Text variant="caption" color="textSecondary">
              You moved up from level {award.previousLevel}. Keep going.
            </Text>
          </View>
          <TrendingUp size={18} color={colors.success} strokeWidth={2} />
        </View>
      </Card>
      <Celebration active focused={motionActive} testID="level-up-celebration" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  card: { borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 2 },
});
