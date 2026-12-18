import { bestPoint, pathProgress, summaryPath, type SummaryLog } from './monthSummary';

const log = (practicedOn: string, value: number | null, extra: Partial<SummaryLog> = {}) => ({
  practicedOn,
  value,
  done: false,
  conditionsMet: [],
  ...extra,
});

describe('the road to the goal (#136)', () => {
  it('draws the best result of each day, and the day the goal was met', () => {
    const path = summaryPath({
      goal: { metricType: 'count', target: 30, conditions: [] },
      startsOn: '2026-12-01',
      lowerIsHarder: false,
      unitCode: 'reps',
      logs: [
        log('2026-12-09', 31),
        log('2026-12-02', 8),
        log('2026-12-02', 12),
        log('2026-12-05', null),
      ],
    });
    expect(path).toEqual({
      kind: 'line',
      points: [
        { day: '2026-12-02', value: 12 },
        { day: '2026-12-09', value: 31 },
      ],
      target: 30,
      lowerIsHarder: false,
      reachedDay: '2026-12-09',
    });
  });

  it('draws every result, but counts the goal only with its conditions', () => {
    const path = summaryPath({
      goal: { metricType: 'count', target: 30, conditions: ['no_help'] },
      startsOn: '2026-12-01',
      lowerIsHarder: false,
      unitCode: 'reps',
      logs: [log('2026-12-03', 32), log('2026-12-10', 30, { conditionsMet: ['no_help'] })],
    });
    expect(path.kind === 'line' && path.points.map((p) => p.value)).toEqual([32, 30]);
    expect(path.reachedDay).toBe('2026-12-10');
  });

  it('comes down to a lower-is-harder goal', () => {
    const path = summaryPath({
      goal: { metricType: 'time', target: 25, conditions: [] },
      startsOn: '2026-12-01',
      lowerIsHarder: true,
      unitCode: 'minutes',
      logs: [log('2026-12-02', 27), log('2026-12-02', 26), log('2026-12-16', 24)],
    });
    expect(path.kind === 'line' && path.points).toEqual([
      { day: '2026-12-02', value: 26 },
      { day: '2026-12-16', value: 24 },
    ]);
    expect(path.reachedDay).toBe('2026-12-16');
  });

  it('counts a streak in a row, starting again after a missed day', () => {
    const path = summaryPath({
      goal: { metricType: 'streak', target: 3, conditions: [] },
      startsOn: '2026-12-01',
      lowerIsHarder: false,
      unitCode: 'days_in_a_row',
      logs: ['01', '02', '04', '05', '06', '06'].map((d) => log(`2026-12-${d}`, null)),
    });
    expect(path.kind === 'line' && path.points.map((p) => p.value)).toEqual([1, 2, 1, 2, 3]);
    expect(path.reachedDay).toBe('2026-12-06');
  });

  it('counts a streak in total, only on days that met the conditions', () => {
    const path = summaryPath({
      goal: { metricType: 'streak', target: 2, conditions: ['one_go'] },
      startsOn: '2026-12-01',
      lowerIsHarder: false,
      unitCode: 'days_in_total',
      logs: [
        log('2026-12-01', null, { conditionsMet: ['one_go'] }),
        log('2026-12-03', null),
        log('2026-12-08', null, { conditionsMet: ['one_go'] }),
      ],
    });
    expect(path.kind === 'line' && path.points).toEqual([
      { day: '2026-12-01', value: 1 },
      { day: '2026-12-08', value: 2 },
    ]);
    expect(path.reachedDay).toBe('2026-12-08');
  });

  it("shows the month's days for a done-or-not goal", () => {
    const path = summaryPath({
      goal: { metricType: 'done', target: null, conditions: [] },
      startsOn: '2027-02-01',
      lowerIsHarder: false,
      unitCode: null,
      logs: [log('2027-02-03', null), log('2027-02-10', null, { done: true })],
    });
    expect(path.kind).toBe('days');
    if (path.kind !== 'days') return;
    expect(path.days).toHaveLength(28);
    expect(path.days.filter((d) => d.practised).map((d) => d.day)).toEqual([
      '2027-02-03',
      '2027-02-10',
    ]);
    expect(path.reachedDay).toBe('2027-02-10');
  });

  it('fills the ring as far as the month got', () => {
    const line = (values: number[], lowerIsHarder = false, reachedDay: string | null = null) =>
      ({
        kind: 'line',
        points: values.map((value, i) => ({ day: `2026-12-0${i + 1}`, value })),
        target: 30,
        lowerIsHarder,
        reachedDay,
      }) as const;
    expect(pathProgress(line([10, 27]))).toBeCloseTo(0.9);
    expect(pathProgress(line([40, 60], true))).toBeCloseTo(0.75);
    expect(pathProgress(line([31], false, '2026-12-01'))).toBe(1);
    expect(pathProgress(line([]))).toBe(0);
    expect(bestPoint(line([40, 35, 50], true).points, true)).toEqual({
      day: '2026-12-02',
      value: 35,
    });
  });
});
