import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const CHALLENGES_GUIDE_KEY = 'codebro.guide.challenges.seen.v1';

/** Tracks the first-run Challenges guide without blocking the first render. */
export function useFirstRunGuide() {
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(CHALLENGES_GUIDE_KEY)
      .then((value) => {
        if (active) setSeen(value === 'seen');
      })
      .catch(() => {
        // Storage failures simply keep the card available for this session.
        if (active) setSeen(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const markSeen = useCallback(() => {
    setSeen(true);
    void AsyncStorage.setItem(CHALLENGES_GUIDE_KEY, 'seen').catch(() => {});
  }, []);

  return { showCard: seen !== true, markSeen };
}
