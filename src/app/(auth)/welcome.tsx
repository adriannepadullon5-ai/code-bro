import { useRouter } from 'expo-router';
import { Award, KeyRound, MailWarning, ShieldCheck } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Circle, Defs, RadialGradient, Stop, Svg } from 'react-native-svg';

import { BroMascot, CodeBroMark } from '@/components/brand';
import { IntroCarousel, type IntroCard } from '@/components/intro/intro-carousel';
import { CodeRain } from '@/components/motion/code-rain';
import { useScreenAmbientMotion } from '@/components/motion/use-screen-ambient-motion';
import { Button, Card, Screen, Tag, Text, Wordmark } from '@/components/ui';
import { useTheme } from '@/theme';

const INTRO_CARDS: IntroCard[] = [
  {
    key: 'scams',
    icon: MailWarning,
    title: 'Spot scams',
    body: 'Slow down, check the sender and look past the message.',
  },
  {
    key: 'passwords',
    icon: KeyRound,
    title: 'Protect passwords',
    body: 'Length, uniqueness and a second lock on every account.',
  },
  {
    key: 'practice',
    icon: ShieldCheck,
    title: 'Practice challenges',
    body: 'Hands-on habits for privacy, networks and suspicious files.',
  },
  {
    key: 'xp',
    icon: Award,
    title: 'Earn XP',
    body: 'Complete lessons, quizzes and challenges to earn XP and unlock badges.',
  },
];

const GLOW_SIZE = 190;

function HeroMark() {
  const { active } = useScreenAmbientMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!active) {
      cancelAnimation(scale);
      scale.value = 1;
      return;
    }
    scale.value = withRepeat(withTiming(1.04, { duration: 1800 }), -1, true);
    return () => cancelAnimation(scale);
  }, [active, scale]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View testID="welcome-hero-mark" style={animatedStyle}>
      <CodeBroMark size={92} label="CodeBro shield" />
    </Animated.View>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors, radii } = useTheme();

  const getStarted = () => router.push('/(auth)/register');
  const signIn = () => router.push('/(auth)/sign-in');

  return (
    <Screen
      scroll
      padded
      edges={['top', 'left', 'right', 'bottom']}
      contentContainerStyle={styles.content}>
      <View style={styles.identityRow}>
        <CodeBroMark size={28} />
        <Wordmark size={22} />
        <View style={styles.spacer} />
        <Tag label="Academy" />
      </View>

      <View style={styles.hero}>
        <View
          testID="welcome-hero-art"
          style={[styles.heroArt, { borderRadius: radii['2xl'] }]}>
          <CodeRain />
          <Svg width={GLOW_SIZE} height={GLOW_SIZE} style={styles.glow} pointerEvents="none">
            <Defs>
              <RadialGradient id="welcomeGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={colors.brandPrimary} stopOpacity={0.22} />
                <Stop offset="100%" stopColor={colors.brandPrimary} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={GLOW_SIZE / 2} cy={GLOW_SIZE / 2} r={GLOW_SIZE / 2} fill="url(#welcomeGlow)" />
          </Svg>
          <HeroMark />
        </View>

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

      <Card tone="brand" style={styles.broCard}>
        <BroMascot size={62} />
        <View style={styles.broCopy}>
          <Text variant="bodySmallMedium">Bro says: go at your own pace.</Text>
          <Text variant="caption" color="textSecondary">
            Short lessons and safe practice, whenever you are ready.
          </Text>
        </View>
      </Card>

      <IntroCarousel cards={INTRO_CARDS} finishLabel="Get started" onFinish={getStarted} />

      <View style={styles.actions}>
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
  heroArt: {
    height: 168,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
  },
  heroBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  broCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
  },
  broCopy: {
    flex: 1,
    gap: 3,
  },
  actions: {
    gap: 12,
  },
  footnote: {
    letterSpacing: 0,
    marginTop: 2,
  },
});
