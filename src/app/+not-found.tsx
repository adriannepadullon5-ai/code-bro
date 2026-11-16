import { useRouter } from 'expo-router';
import { ScanSearch } from 'lucide-react-native';

import { EmptyState, Screen, ScreenHeader } from '@/components/ui';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} padded>
      <ScreenHeader title="Not found" onBack={() => router.back()} />
      <EmptyState
        icon={ScanSearch}
        title="This page went dark"
        description="The screen you were looking for does not exist."
        actionLabel="Back to home"
        onAction={() => router.replace('/(tabs)/home')}
      />
    </Screen>
  );
}
