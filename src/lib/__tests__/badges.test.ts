import {
  BADGE_IDS,
  challengeBadges,
  exerciseBadges,
  lessonBadges,
  quizBadges,
} from '@/lib/badges';

describe('badge criteria', () => {
  it('awards the first-step badge for any lesson and module master for the last one', () => {
    expect(lessonBadges({ moduleCompleted: false, streakCurrent: 1 })).toEqual([
      BADGE_IDS.firstLesson,
    ]);
    expect(lessonBadges({ moduleCompleted: true, streakCurrent: 1 })).toEqual([
      BADGE_IDS.firstLesson,
      BADGE_IDS.moduleMaster,
    ]);
  });

  it('awards phish spotter only on the first pass of the phishing quiz', () => {
    expect(
      quizBadges({
        quizId: 'quiz-phishing',
        passed: true,
        percentage: 80,
        alreadyPassed: false,
        streakCurrent: 1,
      }),
    ).toEqual([BADGE_IDS.phishSpotter]);
    expect(
      quizBadges({
        quizId: 'quiz-phishing',
        passed: true,
        percentage: 80,
        alreadyPassed: true,
        streakCurrent: 1,
      }),
    ).toEqual([]);
  });

  it('awards quiz ace only for a perfect pass', () => {
    expect(
      quizBadges({
        quizId: 'quiz-passwords',
        passed: true,
        percentage: 100,
        alreadyPassed: false,
        streakCurrent: 1,
      }),
    ).toEqual([BADGE_IDS.quizAce]);
    expect(
      quizBadges({
        quizId: 'quiz-passwords',
        passed: true,
        percentage: 99,
        alreadyPassed: false,
        streakCurrent: 1,
      }),
    ).toEqual([]);
  });

  it('awards the streak badge from any activity once seven days are reached', () => {
    expect(lessonBadges({ moduleCompleted: false, streakCurrent: 7 })).toContain(
      BADGE_IDS.streak7,
    );
    expect(exerciseBadges(7)).toEqual([BADGE_IDS.streak7]);
    expect(challengeBadges(7)).toEqual([BADGE_IDS.firstCatch, BADGE_IDS.streak7]);
    expect(exerciseBadges(6)).toEqual([]);
  });

  it('awards first catch for every challenge solve', () => {
    expect(challengeBadges(1)).toEqual([BADGE_IDS.firstCatch]);
  });
});
