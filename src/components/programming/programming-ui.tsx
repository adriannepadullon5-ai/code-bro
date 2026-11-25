import {
  ArrowRight,
  Bug,
  ChevronRight,
  CircleCheck,
  Clock3,
  CodeXml,
  ListOrdered,
  Lock,
  Play,
  SquarePen,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/motion/animated-pressable';
import { useAmbientMotion } from '@/components/motion/use-ambient-motion';
import { Button, Card, ProgressBar, Tag, Text } from '@/components/ui';
import {
  EXERCISE_KIND_LABELS,
  type ProgrammingLanguageOverview,
} from '@/lib/programming';
import { useTheme, type Palette } from '@/theme';
import type { Exercise, ExerciseKind, Lesson } from '@/types';

export const PROGRAMMING_LANGUAGES = ['java', 'python', 'css', 'html'] as const;

export type ProgrammingLanguage = (typeof PROGRAMMING_LANGUAGES)[number];
export type LanguageFilter = 'all' | ProgrammingLanguage;
export type ProgrammingExerciseStatus = 'solved' | 'attempted' | 'locked' | 'start';
export type ProgrammingTutorialStatus = 'notStarted' | 'inProgress' | 'completed';
export type ProgrammingBadgeStatus = ProgrammingExerciseStatus | ProgrammingTutorialStatus;

type PaletteColorKey = Exclude<keyof Palette, 'code'>;

const LANGUAGE_LABELS: Record<ProgrammingLanguage, string> = {
  java: 'Java',
  python: 'Python',
  css: 'CSS',
  html: 'HTML',
};

const LANGUAGE_MONOGRAMS: Record<ProgrammingLanguage, string> = {
  java: 'J',
  python: 'Py',
  css: '#',
  html: '</>',
};

const LANGUAGE_ACCENTS: Record<ProgrammingLanguage, PaletteColorKey> = {
  java: 'warning',
  python: 'success',
  css: 'brandPrimary',
  html: 'danger',
};

const KIND_ICONS: Record<ExerciseKind, LucideIcon> = {
  code: CodeXml,
  'fill-in-the-blank': SquarePen,
  'fix-the-bug': Bug,
  'arrange-code': ListOrdered,
};

const BADGE_CONFIG: Record<
  ProgrammingBadgeStatus,
  { label: string; icon: LucideIcon; color: PaletteColorKey }
> = {
  solved: { label: 'Solved', icon: CircleCheck, color: 'success' },
  attempted: { label: 'Attempted', icon: Clock3, color: 'warning' },
  locked: { label: 'Locked', icon: Lock, color: 'textSecondary' },
  start: { label: 'Start', icon: Play, color: 'textPrimary' },
  notStarted: { label: 'Not started', icon: Play, color: 'textPrimary' },
  inProgress: { label: 'In progress', icon: Clock3, color: 'warning' },
  completed: { label: 'Completed', icon: CircleCheck, color: 'success' },
};

export type ProgrammingFilterOption = {
  value: LanguageFilter;
  label: string;
  count: string;
  accessibilityLabel: string;
};

export type LanguageGroup = {
  language: ProgrammingLanguage;
  label: string;
  items: Exercise[];
};

function isProgrammingLanguage(value: string): value is ProgrammingLanguage {
  return (PROGRAMMING_LANGUAGES as readonly string[]).includes(value);
}

export function languageFromModuleId(moduleId: string): ProgrammingLanguage | null {
  const value = moduleId.replace(/^mod-prog-/, '');
  return isProgrammingLanguage(value) ? value : null;
}

export function languageLabel(language: ProgrammingLanguage): string {
  return LANGUAGE_LABELS[language];
}

export function buildFilterCounts(exercises: readonly Exercise[]): Record<LanguageFilter, string> {
  const count = (language: ProgrammingLanguage) => {
    const inLanguage = exercises.filter((exercise) => exercise.language === language);
    const solved = inLanguage.filter((exercise) => exercise.isCompleted).length;
    return `${solved}/${inLanguage.length}`;
  };
  const allSolved = exercises.filter((exercise) => exercise.isCompleted).length;

  return {
    all: `${allSolved}/${exercises.length}`,
    java: count('java'),
    python: count('python'),
    css: count('css'),
    html: count('html'),
  };
}

export function buildFilterOptions(exercises: readonly Exercise[]): ProgrammingFilterOption[] {
  const counts = buildFilterCounts(exercises);
  const parsed = (value: LanguageFilter) => {
    const [solved, total] = counts[value].split('/');
    return { solved: Number(solved), total: Number(total) };
  };

  const values: { value: LanguageFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    ...PROGRAMMING_LANGUAGES.map((value) => ({ value, label: LANGUAGE_LABELS[value] })),
  ];

  return values.map(({ value, label }) => {
    const { solved, total } = parsed(value);
    return {
      value,
      label,
      count: counts[value],
      accessibilityLabel: `${label}, ${solved} of ${total} solved`,
    };
  });
}

export function buildLanguageGroups(exercises: readonly Exercise[]): LanguageGroup[] {
  return PROGRAMMING_LANGUAGES.map((language) => ({
    language,
    label: LANGUAGE_LABELS[language],
    items: exercises.filter((exercise) => exercise.language === language),
  })).filter((group) => group.items.length > 0);
}

export function getExerciseStatus(
  exercise: Exercise,
  flags: { attempted?: boolean; locked?: boolean } = {},
): ProgrammingExerciseStatus {
  if (flags.locked) return 'locked';
  if (exercise.isCompleted) return 'solved';
  if (flags.attempted) return 'attempted';
  return 'start';
}

/** UI-only memory of items the learner opened, used for Attempted / In progress badges. */
export function mergeVisitedIds(current: readonly string[], id: string): string[] {
  return current.includes(id) ? [...current] : [...current, id];
}

export function getTutorialStatus(
  lesson: Lesson,
  flags: { attempted?: boolean } = {},
): ProgrammingTutorialStatus {
  if (lesson.isCompleted) return 'completed';
  if (flags.attempted) return 'inProgress';
  return 'notStarted';
}

export function getStatusLabel(status: ProgrammingBadgeStatus): string {
  return BADGE_CONFIG[status].label;
}

export function getExerciseStatusLabel(status: ProgrammingExerciseStatus): string {
  return getStatusLabel(status);
}

export function getTutorialStatusLabel(status: ProgrammingTutorialStatus): string {
  return getStatusLabel(status);
}

export function problemAccessibilityLabel(
  exercise: Exercise,
  status: ProgrammingExerciseStatus,
): string {
  return [
    exercise.title,
    EXERCISE_KIND_LABELS[exercise.kind],
    `${exercise.xpReward} XP`,
    getStatusLabel(status).toLowerCase(),
  ].join(', ');
}

export function tutorialAccessibilityLabel(lesson: Lesson, status: ProgrammingTutorialStatus): string {
  const language = languageFromModuleId(lesson.moduleId);
  return [
    lesson.title,
    language ? `${LANGUAGE_LABELS[language]} tutorial` : 'tutorial',
    `${lesson.xpReward} XP`,
    getStatusLabel(status).toLowerCase(),
  ].join(', ');
}

function Stagger({ index, children }: { index: number; children: ReactNode }) {
  const { reduceMotion } = useAmbientMotion();
  return (
    <Animated.View
      style={styles.stagger}
      entering={reduceMotion ? undefined : FadeInDown.delay(Math.min(index, 12) * 45).duration(220)}>
      {children}
    </Animated.View>
  );
}

export function ProgrammingStateBadge({
  status,
  earnedXp,
  bonusEarned = false,
  testID,
}: {
  status: ProgrammingBadgeStatus;
  earnedXp?: number;
  bonusEarned?: boolean;
  testID?: string;
}) {
  const { colors, radii } = useTheme();
  const id = testID ?? 'programming-state-badge';
  const config = BADGE_CONFIG[status];
  const Icon = config.icon;
  const color = colors[config.color];
  const showRewards = status === 'solved' || status === 'completed';

  return (
    <View
      testID={id}
      style={[
        styles.badge,
        { backgroundColor: colors.surfaceSecondary, borderRadius: radii.sm },
      ]}>
      <Icon testID={`${id}-icon`} size={12} color={color} strokeWidth={2} />
      <Text testID={`${id}-label`} variant="captionMedium" style={{ color }} numberOfLines={1}>
        {config.label}
      </Text>
      {showRewards && earnedXp !== undefined ? (
        <Text variant="micro" color="textSecondary" numberOfLines={1}>
          {`${earnedXp} XP earned`}
        </Text>
      ) : null}
      {showRewards && bonusEarned ? (
        <Text variant="micro" color="success" numberOfLines={1}>
          No-hint bonus earned
        </Text>
      ) : null}
    </View>
  );
}

export function ProgrammingKindChip({ kind }: { kind: ExerciseKind }) {
  const { colors, radii } = useTheme();
  const Icon = KIND_ICONS[kind];

  return (
    <View
      testID={`programming-kind-${kind}`}
      style={[styles.kindChip, { backgroundColor: colors.backgroundElevated, borderRadius: radii.xs }]}>
      <Icon size={12} color={colors.textSecondary} strokeWidth={1.8} />
      <Text variant="caption" color="textSecondary" numberOfLines={1}>
        {EXERCISE_KIND_LABELS[kind]}
      </Text>
    </View>
  );
}

export function ProgrammingLanguageTile({
  language,
  compact = false,
}: {
  language: ProgrammingLanguage;
  compact?: boolean;
}) {
  const { colors, radii } = useTheme();
  const accent = colors[LANGUAGE_ACCENTS[language]];
  const size = compact ? 38 : 46;

  return (
    <View
      testID={`programming-language-tile-${language}`}
      accessibilityRole="image"
      accessibilityLabel={`${LANGUAGE_LABELS[language]} language`}
      style={[
        styles.languageTile,
        {
          width: size,
          height: size,
          borderRadius: radii.md,
          backgroundColor: colors.surfaceSecondary,
          borderColor: accent,
        },
      ]}>
      <Text variant={compact ? 'label' : 'subtitle'} style={{ color: colors.textPrimary }}>
        {LANGUAGE_MONOGRAMS[language]}
      </Text>
      <View style={[styles.accentDot, { backgroundColor: accent }]} />
    </View>
  );
}

/** One card per language. Counts are solved/total; visits never count as solved. */
export function ProgrammingLanguageCard({
  entry,
  index,
  onPress,
}: {
  entry: ProgrammingLanguageOverview;
  index: number;
  onPress: () => void;
}) {
  const { colors, radii } = useTheme();
  const progress = entry.total > 0 ? entry.solved / entry.total : 0;
  const lessonLabel =
    entry.lessonState === 'completed'
      ? 'Lesson complete'
      : entry.lessonState === 'inProgress'
        ? 'Lesson in progress'
        : 'Lesson ready';

  return (
    <Stagger index={index}>
      <AnimatedPressable
        testID={`programming-language-card-${entry.language}`}
        accessibilityRole="button"
        accessibilityLabel={`${entry.label}, ${lessonLabel}, ${entry.solved} of ${entry.total} problems solved`}
        accessibilityHint="Open the guided lesson and problems"
        onPress={onPress}
        style={({ pressed }) => [
          styles.languageCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.xl,
            opacity: pressed ? 0.9 : 1,
          },
        ]}>
        <View style={styles.languageTop}>
          <ProgrammingLanguageTile language={entry.language} />
          <View style={styles.languageCopy}>
            <Text testID={`programming-language-title-${entry.language}`} variant="title">
              {entry.label}
            </Text>
            <Text variant="caption" color="textSecondary">
              {lessonLabel}
            </Text>
          </View>
          <ChevronRight size={20} color={colors.textSecondary} strokeWidth={2} />
        </View>
        <Text testID={`programming-language-count-${entry.language}`} variant="bodySmallMedium">
          {`${entry.solved}/${entry.total} solved`}
        </Text>
        <ProgressBar
          value={progress}
          accessibilityLabel={`${entry.label} problems solved: ${entry.solved} of ${entry.total}`}
        />
      </AnimatedPressable>
    </Stagger>
  );
}

export function ProgrammingHeroCard({
  problemsDone,
  problemsTotal,
  tutorialsDone,
  tutorialsTotal,
  continueHint,
  onContinue,
}: {
  problemsDone: number;
  problemsTotal: number;
  tutorialsDone: number;
  tutorialsTotal: number;
  continueHint: string;
  onContinue: () => void;
}) {
  const { colors, radii } = useTheme();
  const problemsProgress = problemsTotal > 0 ? problemsDone / problemsTotal : 0;

  return (
    <Card tone="secondary" style={styles.heroCard} testID="programming-hero">
      <View style={styles.heroTop}>
        <View
          style={[
            styles.heroIcon,
            { backgroundColor: colors.brandPrimarySoft, borderRadius: radii.lg },
          ]}>
          <CodeXml size={26} color={colors.brandPrimary} strokeWidth={1.8} />
        </View>
        <Tag label="CODE LAB" tone="brand" />
      </View>

      <Text variant="h2">Your code lab</Text>
      <Text variant="bodySmall" color="textSecondary">
        Short tutorials and hands-on problems in Java, Python, CSS and HTML. Answers are checked by
        safe patterns — no code you write is ever executed.
      </Text>

      <View style={styles.statRow}>
        <View style={[styles.statTile, { backgroundColor: colors.surface, borderRadius: radii.md }]}>
          <Text variant="caption" color="textSecondary">
            PROBLEMS SOLVED
          </Text>
          <Text testID="programming-progress-problems" variant="h3">
            {`${problemsDone}/${problemsTotal}`}
          </Text>
        </View>
        <View style={[styles.statTile, { backgroundColor: colors.surface, borderRadius: radii.md }]}>
          <Text variant="caption" color="textSecondary">
            TUTORIALS DONE
          </Text>
          <Text testID="programming-progress-tutorials" variant="h3">
            {`${tutorialsDone}/${tutorialsTotal}`}
          </Text>
        </View>
      </View>

      <Text variant="caption" color="textSecondary">
        {`${problemsDone} of ${problemsTotal} problems · ${tutorialsDone} of ${tutorialsTotal} tutorials`}
      </Text>
      <ProgressBar
        value={problemsProgress}
        accessibilityLabel="Programming problems completed"
      />

      <View style={styles.rewardRow}>
        <Tag label="TUTORIAL · 40 XP" tone="accent" />
        <Tag label="PROBLEM · 60 XP" tone="brand" />
        <Tag label="NO-HINT BONUS · +20 XP" tone="success" />
      </View>

      <Button
        title="Continue"
        onPress={onContinue}
        variant="primary"
        size="md"
        fullWidth={false}
        accessibilityHint={continueHint}
        icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        testID="programming-continue"
        style={styles.continueButton}
      />
    </Card>
  );
}

export function ProgrammingTutorialCard({
  lesson,
  status,
  index,
  onPress,
}: {
  lesson: Lesson;
  status: ProgrammingTutorialStatus;
  index: number;
  onPress: () => void;
}) {
  const { colors, radii } = useTheme();
  const language = languageFromModuleId(lesson.moduleId);
  const xpLabel = status === 'completed' ? `+${lesson.xpReward} XP earned` : `+${lesson.xpReward} XP`;

  return (
    <Stagger index={index}>
      <AnimatedPressable
        testID={`programming-tutorial-${lesson.id}`}
        accessibilityRole="button"
        accessibilityLabel={tutorialAccessibilityLabel(lesson, status)}
        onPress={onPress}
        style={({ pressed }) => [
          styles.tutorialCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.xl,
            opacity: pressed ? 0.9 : 1,
          },
        ]}>
        <View style={styles.tutorialTop}>
          {language ? <ProgrammingLanguageTile language={language} /> : null}
          <ProgrammingStateBadge status={status} testID={`tutorial-status-${lesson.id}`} />
        </View>
        <Text testID={`tutorial-title-${lesson.id}`} variant="title" numberOfLines={2}>
          {lesson.title}
        </Text>
        <Text variant="caption" color="textSecondary" numberOfLines={2}>
          {`${language ? LANGUAGE_LABELS[language] : 'Programming'} · ${lesson.estimatedMinutes} min`}
        </Text>
        <Text variant="captionMedium" style={{ color: colors.success }}>
          {xpLabel}
        </Text>
      </AnimatedPressable>
    </Stagger>
  );
}

export function ProgrammingProblemCard({
  exercise,
  status,
  earnedXp,
  bonusEarned = false,
  kindLabel,
  index,
  onPress,
}: {
  exercise: Exercise;
  status: ProgrammingExerciseStatus;
  earnedXp?: number;
  bonusEarned?: boolean;
  kindLabel?: string;
  index: number;
  onPress: () => void;
}) {
  const { colors, radii } = useTheme();
  const language = isProgrammingLanguage(exercise.language) ? exercise.language : null;
  const showReward = status === 'solved';

  return (
    <Stagger index={index}>
      <AnimatedPressable
        testID={`programming-problem-${exercise.id}`}
        accessibilityRole="button"
        accessibilityLabel={problemAccessibilityLabel(exercise, status)}
        accessibilityHint={kindLabel ? `${kindLabel} · checked with safe patterns` : undefined}
        onPress={onPress}
        style={({ pressed }) => [
          styles.problemCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.xl,
            opacity: pressed ? 0.9 : 1,
          },
        ]}>
        {language ? <ProgrammingLanguageTile language={language} compact /> : null}
        <View style={styles.problemCopy}>
          <Text variant="bodySmallMedium" numberOfLines={2}>
            {exercise.title}
          </Text>
          <View style={styles.chipRow}>
            <ProgrammingKindChip kind={exercise.kind} />
            <ProgrammingStateBadge
              status={status}
              earnedXp={showReward ? earnedXp ?? exercise.xpReward : undefined}
              bonusEarned={showReward && bonusEarned}
              testID={`problem-status-${exercise.id}`}
            />
          </View>
          <Text variant="caption" color="textSecondary" numberOfLines={2}>
            {showReward
              ? `${earnedXp ?? exercise.xpReward} XP earned`
              : `${exercise.xpReward} XP · no-hint bonus possible`}
          </Text>
        </View>
        <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2} />
      </AnimatedPressable>
    </Stagger>
  );
}

const styles = StyleSheet.create({
  stagger: { width: '100%' },
  languageCard: {
    width: '100%',
    borderWidth: 1,
    padding: 16,
    gap: 12,
    minHeight: 96,
    minWidth: 0,
  },
  languageTop: { flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 },
  languageCopy: { flex: 1, minWidth: 0, gap: 2 },
  heroCard: { gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  statRow: { flexDirection: 'row', gap: 10 },
  statTile: { flex: 1, gap: 2, padding: 12 },
  rewardRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  continueButton: { marginTop: 4 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  kindChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  languageTile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  accentDot: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tutorialCard: {
    width: '100%',
    borderWidth: 1,
    padding: 14,
    gap: 8,
    minWidth: 0,
  },
  tutorialTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  problemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 12,
  },
  problemCopy: { flex: 1, minWidth: 0, gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
});
