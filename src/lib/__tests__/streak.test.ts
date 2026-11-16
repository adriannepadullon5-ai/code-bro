import {
  addDaysIso,
  advanceStreak,
  buildStreakSummary,
  buildStreakWeek,
  startOfWeekIso,
  todayIso,
} from '@/lib/streak';

describe('learning streaks', () => {
  it('formats the local calendar date', () => {
    expect(todayIso(new Date(2026, 2, 9, 23, 30))).toBe('2026-03-09');
  });

  it('starts a streak on the first activity', () => {
    expect(
      advanceStreak({ streakCurrent: 0, streakLongest: 0, lastActiveOn: null }, '2026-03-09'),
    ).toEqual({
      streakCurrent: 1,
      streakLongest: 1,
      lastActiveOn: '2026-03-09',
      advanced: true,
    });
  });

  it('does not double count the same day', () => {
    expect(
      advanceStreak({ streakCurrent: 4, streakLongest: 6, lastActiveOn: '2026-03-09' }, '2026-03-09'),
    ).toEqual({
      streakCurrent: 4,
      streakLongest: 6,
      lastActiveOn: '2026-03-09',
      advanced: false,
    });
  });

  it('increments after exactly one day', () => {
    const result = advanceStreak(
      { streakCurrent: 4, streakLongest: 6, lastActiveOn: '2026-03-08' },
      '2026-03-09',
    );
    expect(result.streakCurrent).toBe(5);
    expect(result.streakLongest).toBe(6);
    expect(result.advanced).toBe(true);
  });

  it('raises the longest streak when the current one passes it', () => {
    const result = advanceStreak(
      { streakCurrent: 6, streakLongest: 6, lastActiveOn: '2026-03-08' },
      '2026-03-09',
    );
    expect(result.streakCurrent).toBe(7);
    expect(result.streakLongest).toBe(7);
  });

  it('resets after a gap', () => {
    const result = advanceStreak(
      { streakCurrent: 9, streakLongest: 12, lastActiveOn: '2026-03-01' },
      '2026-03-09',
    );
    expect(result.streakCurrent).toBe(1);
    expect(result.streakLongest).toBe(12);
  });

  it('resets when the stored date is invalid', () => {
    const result = advanceStreak(
      { streakCurrent: 3, streakLongest: 3, lastActiveOn: 'not-a-date' },
      '2026-03-09',
    );
    expect(result.streakCurrent).toBe(1);
    expect(result.lastActiveOn).toBe('2026-03-09');
  });

  it('handles month boundaries', () => {
    const result = advanceStreak(
      { streakCurrent: 2, streakLongest: 2, lastActiveOn: '2026-02-28' },
      '2026-03-01',
    );
    expect(result.streakCurrent).toBe(3);
  });

  it('adds calendar days without timezone drift', () => {
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(startOfWeekIso('2026-03-11')).toBe('2026-03-09');
    expect(startOfWeekIso('2026-03-09')).toBe('2026-03-09');
  });

  it('builds a Monday-first week with completed and today flags', () => {
    const week = buildStreakWeek(['2026-03-09', '2026-03-11'], '2026-03-11');
    expect(week.weekStart).toBe('2026-03-09');
    expect(week.weekEnd).toBe('2026-03-15');
    expect(week.weekCompleted).toBe(2);
    expect(week.weekDays.map((day) => day.label)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ]);
    expect(week.weekDays[0]).toMatchObject({ completed: true, isToday: false });
    expect(week.weekDays[2]).toMatchObject({ completed: true, isToday: true });
  });

  it('summarises milestones and the next goal', () => {
    const summary = buildStreakSummary(
      { streakCurrent: 7, streakLongest: 9, lastActiveOn: '2026-03-11' },
      ['2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09', '2026-03-10', '2026-03-11'],
      '2026-03-11',
    );
    expect(summary.milestones).toEqual([
      { days: 3, earned: true },
      { days: 7, earned: true },
      { days: 14, earned: false },
      { days: 30, earned: false },
    ]);
    expect(summary.nextMilestone).toBe(14);
    expect(summary.weekCompleted).toBe(3);
  });
});
