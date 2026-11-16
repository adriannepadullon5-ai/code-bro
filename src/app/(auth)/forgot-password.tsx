import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScaffold } from '@/components/auth-scaffold';
import { Button, Card, Input, Text } from '@/components/ui';
import { getBackend } from '@/services/backend';
import { useTheme } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(
    typeof params.email === 'string' ? params.email : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const value = email.trim();
    if (!EMAIL_PATTERN.test(value)) {
      setError('Enter a valid email address.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await getBackend().auth.requestPasswordReset(value);
      router.push({ pathname: '/(auth)/recovery', params: { email: value } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScaffold
      headerTitle="Account recovery"
      onBack={() => router.replace('/(auth)/sign-in')}
      tag="Let's get you back in"
      heading="Forgot your password?"
      intro="It happens. Enter your account email and we'll send you a secure reset link.">
      <View style={styles.form}>
        <Input
          label="Email address"
          placeholder="maya.chen@example.com"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (error) setError(null);
          }}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          leftIcon={Mail}
          error={error ?? undefined}
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
        />

        <Button
          title="Send reset link"
          onPress={handleSubmit}
          loading={submitting}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        />
      </View>

      <Card tone="secondary" style={styles.noteCard}>
        <View style={styles.noteHeader}>
          <ShieldCheck size={18} color={colors.brandAccent} strokeWidth={1.8} />
          <Text variant="bodySmallMedium">A quick security note</Text>
        </View>
        <Text variant="bodySmall" color="textSecondary">
          CodeBro will never ask for your password by email. Only use the reset link you requested.
        </Text>
      </Card>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Back to sign in"
        onPress={() => router.replace('/(auth)/sign-in')}
        style={styles.centeredLink}
        hitSlop={8}>
        <Text variant="bodySmallMedium" style={{ color: colors.brandPrimary }}>
          Back to sign in
        </Text>
      </Pressable>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 20,
  },
  noteCard: {
    gap: 8,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  centeredLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
});
