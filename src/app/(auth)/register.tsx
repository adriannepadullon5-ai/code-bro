import { useRouter } from 'expo-router';
import { ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScaffold } from '@/components/auth-scaffold';
import { Button, Card, Checkbox, Input, Text } from '@/components/ui';
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = {
  displayName?: string;
  email?: string;
  password?: string;
  terms?: string;
};

export default function RegisterScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const signUp = useAuthStore((state) => state.signUp);
  const clearError = useAuthStore((state) => state.clearError);
  const error = useAuthStore((state) => state.error);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const updateField = (key: keyof FieldErrors) =>
    setFieldErrors((prev) => ({ ...prev, [key]: undefined }));

  const validate = () => {
    const next: FieldErrors = {};
    if (!displayName.trim()) next.displayName = 'Enter your full name.';
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < 12) next.password = 'Use at least 12 characters.';
    if (!acceptedTerms) next.terms = 'Accept the terms to create your account.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    clearError();
    if (!validate()) return;

    setSubmitting(true);
    try {
      await signUp({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
    } catch {
      // The store exposes a friendly message through `error`.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScaffold
      headerTitle="Create account"
      onBack={() => router.replace('/(auth)/welcome')}
      tag="Start your journey"
      heading="Safer starts with you."
      intro="Create your free student account.">
      <View style={styles.form}>
        <Input
          label="Full name"
          placeholder="Maya Chen"
          value={displayName}
          onChangeText={(value) => {
            setDisplayName(value);
            updateField('displayName');
          }}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          leftIcon={UserRound}
          error={fieldErrors.displayName}
          returnKeyType="next"
        />

        <Input
          label="Email address"
          placeholder="maya.chen@example.com"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            updateField('email');
          }}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          leftIcon={Mail}
          error={fieldErrors.email}
          returnKeyType="next"
        />

        <Input
          label="Password"
          placeholder="Create a strong passphrase"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            updateField('password');
          }}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          leftIcon={LockKeyhole}
          hint="Use 12+ characters. A unique passphrase is a great start."
          error={fieldErrors.password}
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
        />

        <View style={styles.terms}>
          <Checkbox
            checked={acceptedTerms}
            onChange={(value) => {
              setAcceptedTerms(value);
              updateField('terms');
            }}
            accessibilityLabel="Accept the Terms of Service and Privacy Policy"
            label="I agree to the Terms of Service and Privacy Policy. My learning progress is saved to my account."
          />
          {fieldErrors.terms ? (
            <Text variant="caption" color="danger">
              {fieldErrors.terms}
            </Text>
          ) : null}
        </View>

        {error ? (
          <Card tone="secondary" style={styles.errorCard}>
            <Text variant="bodySmall" color="danger" accessibilityLiveRegion="polite">
              {error}
            </Text>
          </Card>
        ) : null}

        <Button
          title="Create account"
          onPress={handleSubmit}
          loading={submitting}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        />

        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Sign in to an existing account"
          onPress={() => router.replace('/(auth)/sign-in')}
          style={styles.centeredLink}
          hitSlop={8}>
          <Text variant="bodySmall" color="textSecondary" align="center">
            Already have an account?{' '}
            <Text variant="bodySmallMedium" style={{ color: colors.brandPrimary }}>
              Sign in
            </Text>
          </Text>
        </Pressable>
      </View>

      <Text variant="caption" color="textTertiary" align="center">
        Your learning. Your pace. Your privacy.
      </Text>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 20,
  },
  terms: {
    gap: 6,
  },
  errorCard: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  centeredLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
});
