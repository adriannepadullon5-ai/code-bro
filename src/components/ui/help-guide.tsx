import { CircleHelp, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Card } from './card';
import { Text } from './text';

export type GuideStep = { title: string; body: string };

export const CHALLENGES_GUIDE: readonly GuideStep[] = [
  { title: 'Read the scenario', body: 'Each challenge is a small, fictional situation to inspect.' },
  { title: 'Find the answer', body: 'Look for the clue the task asks about. Hints are available if you get stuck.' },
  { title: 'Submit and learn', body: 'You can only earn XP the first time. Every result explains the reasoning.' },
];

export const CHALLENGE_GUIDE: readonly GuideStep[] = [
  { title: 'Inspect the evidence', body: 'Read the message, link or file before you answer.' },
  { title: 'Answer the question', body: 'Type the exact value or choose the option that fits the clue.' },
  { title: 'Use hints if needed', body: 'Hints reveal part of the answer and cost XP.' },
  { title: 'Read the explanation', body: 'Correct or not, the result tells you what gave it away.' },
];

export const QUIZ_GUIDE: readonly GuideStep[] = [
  { title: 'One question at a time', body: 'Answer, then check. Feedback appears before you move on.' },
  { title: 'Work within the clock', body: 'Timed quizzes submit automatically when time runs out.' },
  { title: 'Review the reason', body: 'Explanations help you learn even when an answer is wrong.' },
];

export const EXERCISE_GUIDE: readonly GuideStep[] = [
  { title: 'Read the task', body: 'The short prompt tells you exactly what the checks look for.' },
  { title: 'Edit the starter code', body: 'Write your solution in the editor. Reveal free hints if you need them.' },
  { title: 'Run the checks', body: 'Your code is inspected for the required pieces and is never executed.' },
  { title: 'Practise again', body: 'Completed exercises stay open. Extra XP is only awarded once.' },
];

export const LEADERBOARD_GUIDE: readonly GuideStep[] = [
  {
    title: 'Weekly window',
    body: 'Weekly rankings use XP earned in the last seven days. All-time uses every XP event.',
  },
  {
    title: 'XP comes from learning',
    body: 'Lessons, quizzes and challenges earn XP. Hint costs can lower your weekly total.',
  },
  {
    title: 'Find your place',
    body: 'Leaders appear first, followed by your neighbours. A gap marks the ranks in between.',
  },
];

export type HelpGuideProps = {
  steps: readonly GuideStep[];
  title?: string;
  label?: string;
  /** Accessible name for the trigger; defaults to `label`. */
  triggerLabel?: string;
  /** Compact header trigger: icon only, with an accessible name. */
  iconOnly?: boolean;
  testID?: string;
  onOpen?: () => void;
};

export function HelpGuide({
  steps,
  title = 'How it works',
  label = 'How it works',
  triggerLabel,
  iconOnly = false,
  testID = 'help-guide-trigger',
  onOpen,
}: HelpGuideProps) {
  const { colors, radii } = useTheme();
  const [visible, setVisible] = useState(false);

  const open = () => {
    setVisible(true);
    onOpen?.();
  };
  const close = () => setVisible(false);

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={triggerLabel ?? label}
        onPress={open}
        style={({ pressed }) => [
          styles.trigger,
          iconOnly ? styles.iconTrigger : null,
          {
            borderColor: colors.border,
            backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
          },
        ]}>
        <CircleHelp size={16} color={colors.brandPrimary} strokeWidth={1.8} />
        {iconOnly ? null : (
          <Text variant="captionMedium" style={{ color: colors.brandPrimary }}>
            {label}
          </Text>
        )}
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <Pressable
            testID="help-guide-backdrop"
            accessibilityRole="button"
            accessibilityLabel="Close guide"
            onPress={close}
            style={styles.backdrop}
          />
          <View
            testID="help-guide-sheet"
            accessible
            accessibilityLabel={title}
            accessibilityViewIsModal
            importantForAccessibility="yes"
            style={[styles.sheet, { backgroundColor: colors.surface, borderRadius: radii.xl }]}>
            <View style={styles.sheetHead}>
              <Text variant="title">{title}</Text>
              <Pressable
                testID="help-guide-close"
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={close}
                hitSlop={8}
                style={styles.closeButton}>
                <X size={20} color={colors.textSecondary} strokeWidth={1.8} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.steps}>
              {steps.map((step, index) => (
                <View key={step.title} style={styles.step}>
                  <View style={[styles.stepNumber, { backgroundColor: colors.brandPrimarySoft }]}>
                    <Text variant="label" style={{ color: colors.brandPrimary }}>
                      {index + 1}
                    </Text>
                  </View>
                  <View style={styles.stepCopy}>
                    <Text variant="bodySmallMedium">{step.title}</Text>
                    <Text variant="bodySmall" color="textSecondary">
                      {step.body}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

export function FirstRunGuideCard({
  visible,
  onOpen,
}: {
  visible: boolean;
  onOpen: () => void;
}) {
  const { colors } = useTheme();
  if (!visible) return null;

  return (
    <Card tone="surface" padded style={styles.card} testID="first-run-guide-card">
      <View style={styles.cardHead}>
        <CircleHelp size={22} color={colors.brandPrimary} strokeWidth={1.8} />
        <Text variant="subtitle">New here? Here&apos;s how challenges work</Text>
      </View>
      <Text variant="bodySmall" color="textSecondary">
        Read the scenario, choose or type an answer, then learn from the result.
      </Text>
      <HelpGuide
        testID="challenges-guide-trigger"
        steps={CHALLENGES_GUIDE}
        onOpen={onOpen}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  trigger: {
    alignSelf: 'flex-start',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
  iconTrigger: {
    width: 44,
    paddingHorizontal: 0,
    justifyContent: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
    padding: 20,
    gap: 16,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
  },
  steps: {
    flexGrow: 0,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCopy: {
    flex: 1,
    gap: 2,
  },
  card: {
    gap: 10,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
