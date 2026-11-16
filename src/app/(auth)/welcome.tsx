import { useRouter } from 'expo-router';
import { ArrowRight, Check, KeyRound, MailWarning } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  BrandMark,
  Button,
  Card,
  Screen,
  Tag,
  Text,
  Wordmark,
} from '@/components/ui';
import { useTheme } from '@/theme';

type PreviewRowProps = {
  icon: typeof Check;
  title: string;
  caption: string;
};

function PreviewRow({ icon: Icon, title, caption }: PreviewRowProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.previewRow}>
      <View style={[styles.previewIcon, { backgroundColor: colors.surfaceSecondary }]}>
        <Icon size={18} color={colors.textPrimary} strokeWidth={1.8} />
      </View>
      <View style={styles.previewCopy}>
        <Text variant="bodySmallMedium">{title}</Text>
        <Text variant="label" color="textSecondary" style={{ letterSpacing: 0 }}>
          {caption}
        </Text>
      </View>
    </View>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const getStarted = () => router.push('/(auth)/register');
  const signIn = () => router.push('/(auth)/sign-in');

  return (
    <Screen
      scroll
      padded
      edges={['top', 'left', 'right', 'bottom']}
      contentContainerStyle={styles.content}>
      <View style={styles.identityRow}>
        <BrandMark size={28} />
        <Wordmark size={22} />
        <View style={styles.spacer} />
        <Tag label="Academy" />
      </View>

      <View style={styles.hero}>
        <Text variant="label" style={{ color: colors.brandAccent }}>
          YOUR FIRST LINE OF DEFENSE
        </Text>
        <Text variant="display">
          Small lessons.{'\n'}Stronger digital{'\n'}confidence.
        </Text>
        <Text variant="body" color="textSecondary" style={styles.heroBody}>
          Learn to spot scams, protect your information and build safer habits. No experience
          needed.
        </Text>
      </View>

      <Card style={styles.journeyCard}>
        <View style={styles.journeyHeader}>
          <BrandMark size={34} />
          <View style={styles.previewCopy}>
            <Text variant="subtitle">Your security journey</Text>
            <Text variant="caption" color="textSecondary">
              6 topics. Real-world confidence.
            </Text>
          </View>
        </View>

        <PreviewRow icon={Check} title="Protect your personal information" caption="Start with the essentials" />
        <PreviewRow icon={MailWarning} title="Recognize a phishing attempt" caption="Practice with safe examples" />
        <PreviewRow icon={KeyRound} title="Build stronger passwords" caption="Make every account safer" />
      </Card>

      <View style={styles.spacer} />

      <View style={styles.actions}>
        <Button
          title="Get started"
          onPress={getStarted}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        />
        <Button title="Sign in" variant="secondary" onPress={signIn} />
        <Text variant="label" color="textSecondary" align="center" style={styles.footnote}>
          Learn at your pace · Built for beginners
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 24,
    paddingTop: 14,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  spacer: {
    flex: 1,
  },
  hero: {
    gap: 14,
  },
  heroBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  journeyCard: {
    padding: 20,
    gap: 16,
  },
  journeyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCopy: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: 12,
  },
  footnote: {
    letterSpacing: 0,
    marginTop: 2,
  },
});
