import {
  calendarOf,
  checkinWeeksOf,
  defaultMonth,
  inSummaryWeek,
  stationState,
  summaryReady,
} from './journey';

const station = (over: object = {}) => ({
  startsOn: '2026-12-01',
  skillId: 's-1',
  confirmedAt: '2026-11-20T10:00:00Z',
  result: null,
  ...over,
});

describe('the state of a station', () => {
  it('follows the result first', () => {
    expect(stationState(station({ result: 'reached' }), '2027-01-01')).toBe('reached');
    expect(stationState(station({ result: 'not_reached' }), '2027-02-01')).toBe('missed');
  });

  it('this month: current, or empty without a confirmed goal', () => {
    expect(stationState(station(), '2026-12-01')).toBe('current');
    expect(stationState(station({ confirmedAt: null }), '2026-12-01')).toBe('empty');
  });

  it('a past month: waiting for its result, or empty', () => {
    expect(stationState(station(), '2027-01-01')).toBe('open');
    expect(stationState(station({ confirmedAt: null }), '2027-01-01')).toBe('empty');
  });

  it('a future month: planned once a challenge is chosen', () => {
    expect(stationState(station(), '2026-11-01')).toBe('planned');
    expect(stationState(station({ skillId: null, confirmedAt: null }), '2026-11-01')).toBe(
      'notChosen',
    );
  });
});

describe('the calendar of a month', () => {
  it('starts on Sunday', () => {
    // 1 December 2026 is a Tuesday: two blanks.
    const december = calendarOf('2026-12-01');
    expect(december.blanks).toBe(2);
    expect(december.days).toHaveLength(31);
    expect(december.days[0]).toBe('2026-12-01');
    expect(calendarOf('2027-02-01').days).toHaveLength(28);
  });
});

describe('the month opened first', () => {
  const months = [
    { monthIndex: 1, startsOn: '2026-12-01' },
    { monthIndex: 2, startsOn: '2027-01-01' },
    { monthIndex: 12, startsOn: '2027-11-01' },
  ];
  it('is this month, or the nearest end of the journey', () => {
    expect(defaultMonth(months, '2027-01-01')).toBe(2);
    expect(defaultMonth(months, '2026-11-01')).toBe(1);
    expect(defaultMonth(months, '2027-12-01')).toBe(12);
    expect(defaultMonth([], '2027-01-01')).toBeNull();
  });
});

describe('the month summary', () => {
  it('is ready on the 1st when the goal was reached', () => {
    expect(summaryReady(station({ result: 'reached' }), '2026-12-31')).toBe(false);
    expect(summaryReady(station({ result: 'reached' }), '2027-01-01')).toBe(true);
  });

  it('waits for the result when the goal was not reached', () => {
    expect(summaryReady(station(), '2027-01-01')).toBe(false);
    expect(summaryReady(station({ result: 'not_reached' }), '2027-01-02')).toBe(true);
  });

  it('is never ready for an empty month', () => {
    expect(summaryReady(station({ confirmedAt: null, result: null }), '2027-01-05')).toBe(false);
  });

  it('is offered on home in the first week of the month', () => {
    expect(inSummaryWeek('2027-01-07')).toBe(true);
    expect(inSummaryWeek('2027-01-08')).toBe(false);
  });

  it('takes the check-ins of every week that touches the month', () => {
    expect(checkinWeeksOf('2026-12-01')).toEqual({ from: '2026-11-25', to: '2026-12-31' });
  });
});
