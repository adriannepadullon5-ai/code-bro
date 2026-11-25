import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BrandMark, Screen, Text, Wordmark } from '@/components/ui';
import { needsOnboarding, useAuthStore, useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';

const SPLASH_DURATION_MS = 1100;

export default function BootScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const status = useAuthStore((state) => state.status);
  const profile = useProfile();
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), SPLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!minElapsed || status === 'loading') return;

    if (status === 'authenticated') {
      if (profile?.isAdmin) {
        router.replace('/admin');
      } else {
        router.replace(needsOnboarding(profile) ? '/onboarding' : '/(tabs)/home');
      }
    } else {
      router.replace('/(auth)/welcome');
    }
  }, [minElapsed, profile, router, status]);

  return (
    <Screen edges={[]} style={styles.container}>
      <View style={styles.identity}>
        <BrandMark variant="badge" size={88} />
        <Wordmark size={36} testID="boot-wordmark" />
        <Text
          testID="boot-tagline"
          variant="bodySmall"
          color="textSecondary"
          align="center"
          numberOfLines={0}
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={styles.tagline}>
          Learn cybersecurity. Build safer habits.
        </Text>
      </View>

      <ActivityIndicator size="small" color={colors.brandPrimary} style={styles.spinner} />

      <Text variant="label" color="textTertiary" style={styles.footer}>
        ACADEMY · v{Constants.expoConfig?.version ?? '0.1.0'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  identity: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
  },
  tagline: {
    width: '100%',
    maxWidth: '100%',
  },
  spinner: {
    marginTop: 20,
  },
  footer: {
    position: 'absolute',
    bottom: 32,
    textAlign: 'center',
  },
});
