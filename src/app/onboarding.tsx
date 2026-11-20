import { useRouter } from 'expo-router';
import { Check, Rocket, Sprout, TrendingUp, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AnimatedProgress } from '@/components/motion/animated-progress';
import { useAmbientMotion } from '@/components/motion/use-ambient-motion';
import { BrandMark, Button, Screen, Tag, Text, Wordmark } from '@/components/ui';
import { INTEREST_OPTIONS } from '@/data/seed';
import { useAuthStore, useProfile } from '@/store/auth-store';
import { useTheme } from '@/theme';
import type { SkillLevel } from '@/types';

const SKILL_OPTIONS: { value: SkillLevel; title: string; caption: string; icon: LucideIcon }[] = [
  {
    value: 'beginner',
    title: 'Start from zero',
    caption: 'Plain-language lessons and safe practice.',
    icon: Sprout,
  },
  {
    value: 'intermediate',
    title: 'I know the basics',
    caption: 'Sharpen habits and spot harder tricks.',
    icon: TrendingUp,
  },
  {
    value: 'advanced',
    title: 'Go deeper',
    caption: 'Hands-on challenges and technical detail.',
    icon: Rocket,
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors, radii } = useTheme();
  const { reduceMotion } = useAmbientMotion();
  const profile = useProfile();
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const signOut = useAuthStore((state) => state.signOut);

  const [skillLevel, setSkillLevel] = useState<SkillLevel>(profile?.skillLevel ?? 'beginner');
  const [interests, setInterests] = useState<string[]>(profile?.interests ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleInterest = (interest: string) => {
    setError(null);
    setInterests((current) =>
      current.includes(interest)
        ? current.filter((entry) => entry !== interest)
        : [...current, interest],
    );
  };

  const handleContinue = async () => {
    if (interests.length === 0) {
      setError('Pick at least one topic so we can recommend the right lessons.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({ skillLevel, interests });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen scroll padded edges={['top', 'left', 'right', 'bottom']} contentContainerStyle={styles.content}>
      <View style={styles.identityRow}>
        <BrandMark size={28} />
        <Wordmark size={22} />
        <View style={styles.spacer} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={() => {
            signOut();
            router.replace('/(auth)/welcome');
          }}
          hitSlop={8}>
          <Text variant="bodySmallMedium" color="textSecondary">
            Sign out
          </Text>
        </Pressable>
      </View>

      <View style={styles.progressSection}>
        <Text variant="caption" color="textSecondary">
          Personalizing your path
        </Text>
        <AnimatedProgress
          value={interests.length > 0 ? 1 : 0.5}
          accessibilityLabel="Personalization progress"
        />
      </View>

      <Animated.View
        style={styles.intro}
        entering={reduceMotion ? undefined : FadeInDown.duration(260)}>
        <Tag label="Personalize" tone="accent" />
        <Text variant="h1">Let&apos;s tune your path.</Text>
        <Text variant="body" color="textSecondary">
          Two quick choices help us pick the lessons you need first. You can change them later in
          your profile.
        </Text>
      </Animated.View>

      <View style={styles.section}>
        <Text variant="title">Where are you starting?</Text>
        <View style={styles.skillList}>
          {SKILL_OPTIONS.map((option) => {
            const selected = skillLevel === option.value;
            const Icon = option.icon;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${option.title}. ${option.caption}`}
                onPress={() => setSkillLevel(option.value)}
                style={({ pressed }) => [
                  styles.skillCard,
                  {
                    borderRadius: radii.xl,
                    borderColor: selected ? colors.brandPrimary : colors.border,
                    backgroundColor: selected ? colors.brandPrimarySoft : colors.surface,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <View
                  style={[
                    styles.skillIcon,
                    {
                      backgroundColor: selected ? colors.surface : colors.surfaceSecondary,
                    },
                  ]}>
                  <Icon size={20} color={selected ? colors.brandPrimary : colors.textPrimary} strokeWidth={1.8} />
                </View>
                <View style={styles.skillCopy}>
                  <Text variant="bodySmallMedium">{option.title}</Text>
                  <Text variant="caption" color="textSecondary">
                    {option.caption}
                  </Text>
                </View>
                <View
                  style={[
                    styles.radio,
                    {
                      borderColor: selected ? colors.brandPrimary : colors.borderStrong,
                      backgroundColor: selected ? colors.brandPrimary : 'transparent',
                    },
                  ]}>
                  {selected ? <Check size={12} color={colors.onPrimary} strokeWidth={3} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="title">What do you want to protect?</Text>
        <Text variant="bodySmall" color="textSecondary">
          Choose as many as you like.
        </Text>
        <View style={styles.chips}>
          {INTEREST_OPTIONS.map((interest) => {
            const selected = interests.includes(interest);
            return (
              <Pressable
                key={interest}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={interest}
                onPress={() => toggleInterest(interest)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    borderRadius: radii.pill,
                    borderColor: selected ? colors.brandPrimary : colors.border,
                    backgroundColor: selected ? colors.brandPrimarySoft : colors.surface,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}>
                {selected ? <Check size={14} color={colors.brandPrimary} strokeWidth={2.4} /> : null}
                <Text
                  variant="bodySmall"
                  numberOfLines={1}
                  style={{ color: selected ? colors.brandPrimary : colors.textPrimary }}>
                  {interest}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.actions}>
        {error ? (
          <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button title="Start learning" onPress={handleContinue} loading={saving} />
        <Text variant="caption" color="textTertiary" align="center">
          Your answers only shape recommendations. They are never shared.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 24,
    paddingTop: 14,
    paddingBottom: 28,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  spacer: {
    flex: 1,
  },
  progressSection: {
    gap: 8,
  },
  intro: {
    gap: 10,
  },
  section: {
    gap: 10,
  },
  skillList: {
    gap: 10,
  },
  skillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    padding: 12,
  },
  skillIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skillCopy: {
    flex: 1,
    gap: 2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    maxWidth: '100%',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  actions: {
    gap: 12,
    marginTop: 'auto',
  },
});
