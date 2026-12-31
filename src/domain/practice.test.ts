import {
  addDays,
  bestValue,
  daysInMonth,
  daysLeft,
  fromClock,
  gapToTarget,
  goalProgress,
  loggableDays,
  meetsGoal,
  momentAfterLog,
  openCheckinWeek,
  plannedHours,
  reachedOn,
  roadProgress,
  sessionsInWeek,
  streakDays,
  toClock,
  weekHasCheckin,
  weekStart,
} from './practice';

const run = { metricType: 'time', target: 25, conditions: ['one_go'] };
const log = (value: number | null, conditionsMet: string[] = [], done = false) => ({
  value,
  done,
  conditionsMet,
});

describe('meetsGoal', () => {
  it('needs the number and every condition', () => {
    expect(meetsGoal(run, true, log(24.5, ['one_go']))).toBe(true);
    expect(meetsGoal(run, true, log(24.5))).toBe(false);
    expect(meetsGoal(run, true, log(26, ['one_go']))).toBe(false);
  });

  it('counts exactly the number as reached, both ways', () => {
    expect(meetsGoal(run, true, log(25, ['one_go']))).toBe(true);
    expect(meetsGoal({ metricType: 'count', target: 20, conditions: [] }, false, log(20))).toBe(
      true,
    );
    expect(meetsGoal({ metricType: 'count', target: 20, conditions: [] }, false, log(19))).toBe(
      false,
    );
  });

  it('takes "I did it" for a done-or-not goal, and never one session for a streak', () => {
    const done = { metricType: 'done', target: null, conditions: [] };
    expect(meetsGoal(done, false, log(null, [], true))).toBe(true);
    expect(meetsGoal(done, false, log(null))).toBe(false);
    expect(meetsGoal({ metricType: 'streak', target: 5, conditions: [] }, false, log(9))).toBe(
      false,
    );
  });
});

describe('numbers', () => {
  it('measures the gap toward the goal', () => {
    expect(gapToTarget(26 + 40 / 60, 25, true)).toBeCloseTo(100 / 60);
    expect(gapToTarget(17, 20, false)).toBe(3);
    expect(gapToTarget(21, 20, false)).toBe(0);
  });

  it('finds the best value, lower or higher', () => {
    expect(bestValue([27, null, 26.5, 29], true)).toBe(26.5);
    expect(bestValue([12, 15, null], false)).toBe(15);
    expect(bestValue([null], false)).toBeNull();
  });

  it('turns time into wheels and back', () => {
    expect(toClock(26 + 40 / 60, 'minutes')).toEqual([26, 40]);
    expect(fromClock(26, 40, 'minutes')).toBeCloseTo(26.6667, 4);
    expect(toClock(95, 'seconds')).toEqual([1, 35]);
    expect(fromClock(1, 35, 'seconds')).toBe(95);
    expect(toClock(1.5, 'hours')).toEqual([1, 30]);
  });
});

describe('days', () => {
  it('starts weeks on Sunday', () => {
    expect(weekStart('2026-12-09')).toBe('2026-12-06');
    expect(weekStart('2026-12-06')).toBe('2026-12-06');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('counts every session of the week, two on a day included', () => {
    const days = ['2026-12-05', '2026-12-06', '2026-12-08', '2026-12-08', '2026-12-13'];
    expect(sessionsInWeek(days, '2026-12-09')).toBe(3);
  });

  it('offers the month up to today, and the day after the month ends', () => {
    expect(loggableDays('2026-12-01', '2026-12-03')).toEqual([
      '2026-12-03',
      '2026-12-02',
      '2026-12-01',
    ]);
    expect(loggableDays('2026-12-01', '2027-01-01')[0]).toBe('2026-12-31');
    expect(loggableDays('2026-12-01', '2027-01-02')).toEqual([]);
    expect(loggableDays('2026-12-01', '2026-11-30')).toEqual([]);
  });
});

describe('momentAfterLog', () => {
  const base = {
    reachedBefore: false,
    meetsGoal: false,
    value: null,
    previousBest: 26.5,
    lowerIsHarder: true,
    sessionsBefore: 2,
    sessionsPerWeek: 5,
  };

  it('celebrates the goal first, then a new best, then a full week', () => {
    expect(momentAfterLog({ ...base, meetsGoal: true, value: 24, sessionsBefore: 4 })).toBe(
      'reached',
    );
    expect(momentAfterLog({ ...base, value: 26, sessionsBefore: 4 })).toBe('record');
    expect(momentAfterLog({ ...base, sessionsBefore: 4 })).toBe('week');
    expect(momentAfterLog(base)).toBeNull();
  });

  it('does not call the first measurement or a tie a record, nor celebrate the goal twice', () => {
    expect(momentAfterLog({ ...base, value: 30, previousBest: null })).toBeNull();
    expect(momentAfterLog({ ...base, value: 26.5 })).toBeNull();
    expect(momentAfterLog({ ...base, reachedBefore: true, meetsGoal: true, value: 20 })).toBeNull();
  });
});

describe('home (#70)', () => {
  it('counts a streak in a row or in total', () => {
    const days = [
      '2026-12-01',
      '2026-12-02',
      '2026-12-02',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ];
    expect(streakDays(days, true)).toBe(3);
    expect(streakDays(days, false)).toBe(5);
    expect(streakDays([], true)).toBe(0);
  });

  it('fills the ring toward the goal', () => {
    const base = { metricType: 'time', target: 60, lowerIsHarder: true, reached: false };
    expect(goalProgress({ ...base, best: 120 })).toBe(0.5);
    expect(goalProgress({ ...base, best: null })).toBe(0);
    expect(goalProgress({ ...base, best: 60, reached: true })).toBe(1);
    expect(goalProgress({ ...base, metricType: 'count', lowerIsHarder: false, best: 15 })).toBe(
      0.25,
    );
    expect(goalProgress({ ...base, metricType: 'count', lowerIsHarder: false, best: 90 })).toBe(1);
    expect(goalProgress({ ...base, metricType: 'done', target: null, best: null })).toBe(0);
  });

  it('counts the days left in the month', () => {
    expect(daysLeft('2026-12-01', '2026-12-09')).toBe(22);
    expect(daysLeft('2026-12-01', '2026-12-31')).toBe(0);
  });

  it('plans the month in hours', () => {
    // 5 x 30 minutes a week over 28 days = 20 sessions = 10 hours.
    expect(plannedHours('2027-02-01', 5, 30)).toBe(10);
  });

  it('opens the check-in from Thursday to the end of Saturday', () => {
    expect(openCheckinWeek('2026-12-09')).toBeNull(); // Wednesday
    expect(openCheckinWeek('2026-12-10')).toBe('2026-12-06'); // Thursday
    expect(openCheckinWeek('2026-12-11')).toBe('2026-12-06'); // Friday
    expect(openCheckinWeek('2026-12-12')).toBe('2026-12-06'); // Saturday
    expect(openCheckinWeek('2026-12-13')).toBeNull(); // Sunday
  });

  it('gives a week a check-in only when the journey started by its Wednesday', () => {
    // The week of Sunday 27 December 2026.
    expect(weekHasCheckin('2026-12-27', '2026-12-30')).toBe(true); // Wednesday
    expect(weekHasCheckin('2026-12-27', '2026-12-31')).toBe(false); // Thursday
    expect(weekHasCheckin('2026-12-27', '2027-01-01')).toBe(false); // Friday, as in 2027
    expect(weekHasCheckin('2027-01-03', '2027-01-01')).toBe(true); // the next, full week
    expect(weekHasCheckin('2027-01-03', null)).toBe(false); // no journey
  });
});

describe("home as in Miri's demo 5", () => {
  it('counts the days of the month', () => {
    expect(daysInMonth('2026-12-01')).toBe(31);
    expect(daysInMonth('2027-02-01')).toBe(28);
  });

  it('finds the first day the whole goal was met', () => {
    const goal = { metricType: 'time', target: 25, conditions: ['one_go'] };
    const log = (practicedOn: string, value: number, conditionsMet = ['one_go']) => ({
      practicedOn,
      value,
      done: false,
      conditionsMet,
    });
    expect(reachedOn(goal, true, [log('2026-12-09', 24), log('2026-12-04', 24.5, [])])).toBe(
      '2026-12-09',
    );
    expect(reachedOn(goal, true, [log('2026-12-04', 26)])).toBeNull();
  });

  it('places the best on the road from the first result to the goal', () => {
    // 29:10 first, 26:40 best, 25:00 goal: 150 of 250 seconds.
    expect(roadProgress(29 + 10 / 60, 26 + 40 / 60, 25, true)).toBeCloseTo(0.6);
    expect(roadProgress(10, 15, 20, false)).toBe(0.5);
    expect(roadProgress(29, 24, 25, true)).toBe(1);
    expect(roadProgress(25.5, 25.5, 25, true)).toBe(0);
  });
});
