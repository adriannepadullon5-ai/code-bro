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

  it('awards social spotter and clean machine on the first pass of their quizzes', () => {
    expect(
      quizBadges({
        quizId: 'quiz-social-engineering',
        passed: true,
        percentage: 80,
        alreadyPassed: false,
        streakCurrent: 1,
      }),
    ).toEqual([BADGE_IDS.socialSpotter]);
    expect(
      quizBadges({
        quizId: 'quiz-malware-defense',
        passed: true,
        percentage: 80,
        alreadyPassed: false,
        streakCurrent: 1,
      }),
    ).toEqual([BADGE_IDS.cleanMachine]);
    expect(
      quizBadges({
        quizId: 'quiz-social-engineering',
        passed: false,
        percentage: 80,
        alreadyPassed: false,
        streakCurrent: 1,
      }),
    ).toEqual([]);
  });

  it('awards device defender when the mobile safety module completes', () => {
    expect(
      lessonBadges({
        moduleCompleted: true,
        streakCurrent: 1,
        moduleId: 'mod-mobile-safety',
      }),
    ).toContain(BADGE_IDS.deviceDefender);
    expect(
      lessonBadges({
        moduleCompleted: true,
        streakCurrent: 1,
        moduleId: 'mod-phishing',
      }),
    ).not.toContain(BADGE_IDS.deviceDefender);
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

  it('awards code starter for the first programming problem', () => {
    expect(
      exerciseBadges({
        streakCurrent: 1,
        solvedExerciseIds: ['ex-url-safety'],
        exercises: [],
      }),
    ).toEqual([]);
    expect(
      exerciseBadges({
        streakCurrent: 1,
        solvedExerciseIds: ['ex-prog-java-fill'],
        exercises: [],
      }),
    ).toEqual([BADGE_IDS.codeStarter]);
  });

  it('awards bug squasher after five solved fix-the-bug problems', () => {
    const exercises = Array.from({ length: 6 }, (_, index) => ({
      id: `ex-prog-fix-${index + 1}`,
      kind: 'fix-the-bug' as const,
    }));
    const solvedExerciseIds = exercises.slice(0, 5).map((exercise) => exercise.id);

    expect(
      exerciseBadges({ streakCurrent: 1, solvedExerciseIds, exercises }),
    ).toEqual([BADGE_IDS.codeStarter, BADGE_IDS.bugSquasher]);
    expect(
      exerciseBadges({
        streakCurrent: 1,
        solvedExerciseIds: solvedExerciseIds.slice(0, 4),
        exercises,
      }),
    ).toEqual([BADGE_IDS.codeStarter]);
  });
});
