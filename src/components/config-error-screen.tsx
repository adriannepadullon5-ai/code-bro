import { CircleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Screen, Text } from '@/components/ui';
import { useTheme } from '@/theme';

const DEFAULT_MISSING_KEYS = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
];

export type ConfigErrorScreenProps = {
  /** Environment variables that are missing. Defaults to both Supabase keys. */
  missingKeys?: string[];
};

/**
 * Shown instead of the app when the backend configuration is incomplete: no
 * Supabase URL/anon key, or an unrecognized EXPO_PUBLIC_BACKEND_MODE. This is a
 * configuration error, not a runtime failure, so there is no retry action: the
 * env vars must be set and the app rebuilt.
 */
export function ConfigErrorScreen({ missingKeys = DEFAULT_MISSING_KEYS }: ConfigErrorScreenProps) {
  const { colors } = useTheme();
  const hasMissingKeys = missingKeys.length > 0;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} style={styles.container}>
      <View style={[styles.iconCircle, { backgroundColor: colors.dangerSoft }]}>
        <CircleAlert size={30} color={colors.danger} strokeWidth={1.6} />
      </View>

      <Text variant="h1" align="center">
        Backend is not configured
      </Text>

      <Text variant="body" color="textSecondary" align="center" style={styles.body}>
        {hasMissingKeys
          ? 'The required environment variables are missing or invalid. Set them and rebuild the app.'
          : 'EXPO_PUBLIC_BACKEND_MODE is not a valid value. Use “supabase” with valid keys, or “demo”.'}
      </Text>

      {hasMissingKeys ? (
        <View style={[styles.keys, { backgroundColor: colors.surfaceSecondary }]}>
          {missingKeys.map((key) => (
            <Text key={key} variant="mono" align="center">
              {key}
            </Text>
          ))}
        </View>
      ) : null}

      <Text variant="caption" color="textTertiary" align="center">
        For local development, set EXPO_PUBLIC_BACKEND_MODE=demo and provide the
        demo email/password variables.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 14,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    maxWidth: 340,
  },
  keys: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
});
