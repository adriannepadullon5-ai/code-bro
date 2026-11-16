import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowRight, Clock3, MailCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScaffold } from '@/components/auth-scaffold';
import { Button, Card, Text } from '@/components/ui';
import { getBackend } from '@/services/backend';
import { useTheme } from '@/theme';

export default function RecoveryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === 'string' && params.email ? params.email : 'your email address';

  const [status, setStatus] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const handleResend = async () => {
    if (email === 'your email address') return;
    setResending(true);
    setStatus(null);
    try {
      await getBackend().auth.requestPasswordReset(email);
      setStatus('A new reset link is on its way.');
    } catch (cause) {
      setStatus(cause instanceof Error ? cause.message : 'Could not resend the link.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthScaffold
      headerTitle="Check your inbox"
      onBack={() => router.replace('/(auth)/sign-in')}
      tag="Reset request sent"
      heading="You've got mail."
      intro="If an account exists for this address, a password reset link is on its way.">
      <View style={styles.cards}>
        <Card style={styles.emailCard}>
          <Text variant="caption" color="textSecondary">
            Recovery email
          </Text>
          <Text variant="subtitle" numberOfLines={1}>
            {email}
          </Text>
        </Card>

        <Card style={styles.tipCard}>
          <View style={styles.tipHeader}>
            <View style={[styles.tipIcon, { backgroundColor: colors.surfaceSecondary }]}>
              <Clock3 size={19} color={colors.textPrimary} strokeWidth={1.8} />
            </View>
            <Text variant="bodySmallMedium" style={styles.tipTitle}>
              Open the link within 30 minutes
            </Text>
          </View>
          <Text variant="bodySmall" color="textSecondary">
            Check your spam folder too. For your security, the link can only be used once.
          </Text>
        </Card>
      </View>

      <View style={styles.actions}>
        <Button
          title="Return to sign in"
          onPress={() => router.replace('/(auth)/sign-in')}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        />
        <Button
          title="Resend email"
          variant="secondary"
          onPress={handleResend}
          loading={resending}
          disabled={email === 'your email address'}
        />
        {status ? (
          <View style={styles.statusRow}>
            <MailCheck size={16} color={colors.success} strokeWidth={1.8} />
            <Text variant="caption" color="success" accessibilityLiveRegion="polite">
              {status}
            </Text>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Change recovery email"
          onPress={() =>
            router.replace({
              pathname: '/(auth)/forgot-password',
              params: email === 'your email address' ? {} : { email },
            })
          }
          style={styles.centeredLink}
          hitSlop={8}>
          <Text variant="bodySmall" color="textSecondary" align="center">
            Wrong address?{' '}
            <Text variant="bodySmallMedium" style={{ color: colors.brandPrimary }}>
              Change recovery email
            </Text>
          </Text>
        </Pressable>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  cards: {
    gap: 12,
  },
  emailCard: {
    gap: 8,
  },
  tipCard: {
    gap: 10,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: {
    flex: 1,
  },
  actions: {
    gap: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  centeredLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
});
