import { AdminHeader } from '@admin/components/admin';
import { Screen, Text } from '@/components/ui';
import NavItemDebugScreen from '@admin/dev/nav-item-debug';

/** Development-only console fixture for checking Android nav text alignment. */
export default function AdminDebugNavRoute() {
  return (
    <Screen edges={[]} wide>
      <AdminHeader
        title="Nav debug"
        breadcrumb={['Console', 'Nav debug']}
        subtitle="Development only · capture on a phone"
      />
      {__DEV__ ? (
        <NavItemDebugScreen />
      ) : (
        <Text variant="bodySmall" color="textSecondary">
          This fixture is unavailable in release builds.
        </Text>
      )}
    </Screen>
  );
}
