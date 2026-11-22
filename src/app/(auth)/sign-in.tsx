import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { ArrowRight, Mail, ShieldUser } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScaffold } from '@/components/auth-scaffold';
import {
  Button,
  Card,
  Checkbox,
  Input,
  Text,
} from '@/components/ui';
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/theme';

const REMEMBERED_EMAIL_KEY = 'codebro.auth.rememberedEmail.v1';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const signIn = useAuthStore((state) => state.signIn);
  const clearError = useAuthStore((state) => state.clearError);
  const error = useAuthStore((state) => state.error);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(REMEMBERED_EMAIL_KEY)
      .then((value) => {
        if (active && value) setEmail(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const validate = () => {
    const next: { email?: string; password?: string } = {};
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    clearError();
    if (!validate()) return;

    setSubmitting(true);
    try {
      await signIn({ email: email.trim(), password });
      if (rememberMe) {
        await AsyncStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim().toLowerCase());
      } else {
        await AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch {
      // The store exposes a friendly message through `error`.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScaffold
      headerTitle="CodeBro"
      onBack={() => router.replace('/(auth)/welcome')}
      tag="Student access"
      heading="Welcome back."
      intro="Your next safer habit starts here.">
      <View style={styles.form}>
        <Input
          label="Email address"
          placeholder="maya.chen@example.com"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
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
          placeholder="Enter your password"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
          }}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
          error={fieldErrors.password}
        />

        <View testID="password-row" style={styles.passwordRow}>
          <Checkbox
            testID="remember-checkbox"
            checked={rememberMe}
            onChange={setRememberMe}
            label="Remember me"
            accessibilityLabel="Remember my email address"
            style={styles.rememberCheckbox}
          />
          <Pressable
            testID="forgot-password-link"
            accessibilityRole="link"
            accessibilityLabel="Forgot password"
            onPress={() => router.push('/(auth)/forgot-password')}
            hitSlop={8}
            style={styles.forgotLink}>
            <Text
              testID="forgot-password-label"
              variant="bodySmallMedium"
              numberOfLines={1}
              style={{ color: colors.brandPrimary }}>
              Forgot password?
            </Text>
          </Pressable>
        </View>

        {error ? (
          <Card tone="secondary" style={styles.errorCard}>
            <Text variant="bodySmall" color="danger" accessibilityLiveRegion="polite">
              {error}
            </Text>
          </Card>
        ) : null}

        <Button
          title="Sign in"
          onPress={handleSubmit}
          loading={submitting}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        />

        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Create an account"
          onPress={() => router.push('/(auth)/register')}
          style={styles.centeredLink}
          hitSlop={8}>
          <Text variant="bodySmall" color="textSecondary" align="center">
            New to CodeBro?{' '}
            <Text variant="bodySmallMedium" style={{ color: colors.brandPrimary }}>
              Create an account
            </Text>
          </Text>
        </Pressable>
      </View>

      <Card tone="secondary" style={styles.adminCard}>
        <View style={styles.adminRow}>
          <View style={[styles.adminIcon, { backgroundColor: colors.surface }]}>
            <ShieldUser size={20} color={colors.textPrimary} strokeWidth={1.8} />
          </View>
          <View style={styles.adminCopy}>
            <Text variant="bodySmallMedium">Managing your academy?</Text>
            <Text variant="caption" color="textSecondary">
              Authorized administrators only
            </Text>
          </View>
        </View>
        <Button
          title="Admin sign in"
          variant="outline"
          size="md"
          onPress={() => router.push('/settings')}
          accessibilityHint="Admin tools are planned for a later release"
        />
        <Text variant="caption" color="textTertiary">
          Use your administrator email and password above, then choose Admin sign in.
        </Text>
      </Card>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 20,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // On narrow phones the checkbox label must never squeeze the reset link
    // into a clipped sliver; let the row wrap instead.
    flexWrap: 'wrap',
    gap: 12,
  },
  rememberCheckbox: {
    flexShrink: 1,
    minWidth: 0,
  },
  forgotLink: {
    flexShrink: 0,
    paddingVertical: 4,
  },
  errorCard: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  centeredLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  adminCard: {
    gap: 12,
  },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adminIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminCopy: {
    flex: 1,
    gap: 2,
  },
});
