import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';

import { checkContentVersion } from '@/lib/content-version';
import { getBackend } from '@/services/backend';

/**
 * Watches for admin content changes while the app is running. Checks the
 * server counter on mount, whenever the app returns to the foreground, and
 * whenever the device reconnects. A changed counter clears the offline content
 * cache so the next screen mount refetches from the backend.
 */
export function useContentVersionCheck() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let inFlight = false;

    const check = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        await checkContentVersion(queryClient, getBackend());
      } catch {
        // Backend is unconfigured or unreachable; retry on the next event.
      } finally {
        inFlight = false;
      }
    };

    void check();

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    const network = Network.addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void check();
    });

    return () => {
      appState.remove();
      network.remove();
    };
  }, [queryClient]);
}
