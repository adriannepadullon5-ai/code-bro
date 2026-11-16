import { Check } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type StreakDay = {
  label: string;
  completed: boolean;
  isToday?: boolean;
};

export type StreakWeekProps = {
  days: readonly StreakDay[];
  circleSize?: number;
  style?: StyleProp<ViewStyle>;
};

export function StreakWeek({ days, circleSize = 32, style }: StreakWeekProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.row, style]}>
      {days.map((day) => (
        <View
          key={day.label}
          accessible
          accessibilityLabel={`${day.label}${day.completed ? ', completed' : ', not completed'}${
            day.isToday ? ', today' : ''
          }`}
          style={styles.day}>
          <Text
            variant="caption"
            style={{
              color: day.isToday ? colors.brandPrimary : colors.textSecondary,
              fontSize: 11,
            }}>
            {day.label}
          </Text>
          <View
            style={[
              styles.circle,
              {
                width: circleSize,
                height: circleSize,
                borderRadius: circleSize / 2,
                backgroundColor: day.completed ? colors.successSoft : colors.surfaceSecondary,
                borderColor: day.isToday ? colors.brandPrimary : colors.border,
              },
            ]}>
            {day.completed ? (
              <Check size={circleSize * 0.45} color={colors.success} strokeWidth={2.4} />
            ) : (
              <View
                style={[
                  styles.dot,
                  { backgroundColor: day.isToday ? colors.brandPrimary : colors.borderStrong },
                ]}
              />
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    width: '100%',
    gap: 4,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
