import { Screen, ScreenHeader, Text } from '@/components/ui';
import LeaderboardFixture from '@admin/dev/leaderboard-fixture';

/** Development-only fixture for capturing leaderboard overview states. */
export default function DebugLeaderboardRoute() {
  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} wide>
      <ScreenHeader title="Leaderboard debug" />
      {__DEV__ ? (
        <LeaderboardFixture />
      ) : (
        <Text variant="bodySmall" color="textSecondary">
          This fixture is unavailable in release builds.
        </Text>
      )}
    </Screen>
  );
}
