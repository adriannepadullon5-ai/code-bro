import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from '@jest/globals';

const root = path.resolve(__dirname, '../../..');

function source(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

describe('Part 3 guidance wiring', () => {
  it('places a help trigger in the challenge, quiz and exercise bodies', () => {
    const screens = [
      ['src/app/challenge/[challengeId].tsx', 'challenge-help'],
      ['src/app/quiz/[quizId]/index.tsx', 'quiz-help'],
      ['src/app/exercise/[exerciseId].tsx', 'exercise-help'],
    ] as const;

    screens.forEach(([file, testID]) => {
      const text = source(file);
      expect(text).toContain('<HelpGuide');
      expect(text).toContain(`testID="${testID}"`);
    });
  });

  it('shows the first-run guide card on the Challenges screen', () => {
    const text = source('src/app/(tabs)/challenges.tsx');
    expect(text).toContain('useFirstRunGuide');
    expect(text).toContain('<FirstRunGuideCard');
  });

  it('uses the shared segmented control at full width on Learn', () => {
    const text = source('src/app/(tabs)/learn.tsx');
    expect(text).toContain('<SegmentedControl<LearnFilter>');
    expect(text).not.toMatch(/filter:\s*\{[^}]*minHeight/);
  });

  it('reuses the shared input outline reset in every form surface', () => {
    const adminFields = source('src/components/admin/fields.tsx');
    const exercise = source('src/app/exercise/[exerciseId].tsx');
    expect(adminFields).toContain('NO_OUTLINE');
    expect(exercise).toContain('NO_OUTLINE');
  });
});
