import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { LoadingState, Screen } from '@/components/ui';

/**
 * Compatibility deep link. The destination is now called Learners in the
 * console navigation, but old bookmarks and links still resolve.
 */
export default function AdminUsersRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/learners');
  }, [router]);

  return (
    <Screen edges={[]} wide>
      <LoadingState message="Opening learners…" />
    </Screen>
  );
}
