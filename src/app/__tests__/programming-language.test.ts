import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

function source(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

const languageScreen = () => source('src/app/programming/[language].tsx');
const exerciseScreen = () => source('src/app/exercise/[exerciseId].tsx');

describe('guided programming language screen', () => {
  it('is registered as a route', () => {
    expect(source('src/app/_layout.tsx')).toContain(
      '<Stack.Screen name="programming/[language]" />',
    );
  });

  it('puts the always-open lesson before the problems section', () => {
    const screen = languageScreen();
    const lesson = screen.indexOf('testID="programming-language-lesson"');
    const problems = screen.indexOf('testID="programming-language-problems"');

    expect(lesson).toBeGreaterThan(-1);
    expect(problems).toBeGreaterThan(lesson);
    expect(screen).not.toContain('isLocked');
    expect(screen).not.toContain('SegmentedControl');
  });

  it('marks the lesson complete with its XP and unlocks immediately', () => {
    const screen = languageScreen();
    expect(screen).toContain('Mark complete (+${lesson.xpReward} XP)');
    expect(screen).toContain('const unlocked = allLessonsCompleted || award !== null;');
    expect(screen).toContain('testID="programming-lesson-success"');
  });

  it('explains the locked problems and offers a button back to the lesson', () => {
    const screen = languageScreen();
    expect(screen).toContain('testID="programming-problems-locked"');
    expect(screen).toContain('programmingLockedMessage(language)');
    expect(screen).toContain('testID="programming-focus-lesson"');
    expect(screen).toContain('AccessibilityInfo.setAccessibilityFocus');
  });

  it('always returns to the Programming home', () => {
    const screen = languageScreen();
    expect(screen).toContain("router.replace('/(tabs)/programming')");
    expect(screen).not.toContain('router.back()');
  });

  it('invalidates the programming catalog when a lesson is completed', () => {
    const hook = source('src/hooks/use-learning.ts');
    expect(hook).toContain('invalidateQueries({ queryKey: learningKeys.programming() })');
  });
});

describe('programming exercise guard wiring', () => {
  it('maps the locked backend code to a visible lesson message', () => {
    const screen = exerciseScreen();
    expect(screen).toContain('PROGRAMMING_LESSON_REQUIRED_CODE');
    expect(screen).toContain('hasBackendErrorCode');
    expect(screen).toContain('testID="exercise-locked"');
    expect(screen).toContain('programmingLockedMessage(language)');
  });

  it('reveals hints and solutions through guarded server calls', () => {
    const screen = exerciseScreen();
    expect(screen).toContain('useRevealExerciseHint');
    expect(screen).toContain('useRevealExerciseSolution');
    expect(screen).toContain('PROGRAMMING_SOLUTION_NOT_READY_CODE');
    expect(screen).toContain('setRevealedHints((count) => count + 1)');
    expect(screen).toContain('setSolutionText(answer)');
  });

  it('always returns programming learners to the Programming home', () => {
    const screen = exerciseScreen();
    expect(screen).toContain("router.replace('/(tabs)/programming')");
  });
});
