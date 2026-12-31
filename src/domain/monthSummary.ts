// The month summary's "road to the goal" (#136, decisions of 18.12, Odelya): what its chart draws.
//
// - A goal with a number: each day's best result, all of the day's sessions included, and the
//   day the goal was reached, which counts only a session that met every condition (rule 4).
//   For a lower-is-harder unit (time to finish, pace) the line comes down to the goal.
// - A streak: the days counted so far on each day that counted (only days whose session met every
//   condition), in a row or in total by the unit, and the first day they reached the goal.
// - Done or not: no number to draw, so the month's days instead: practised or not, and the day
//   it was done.

import {
  addDays,
  better,
  daysInMonth,
  type GoalNumber,
  type LogInput,
  reachedOn,
} from './practice';

export type SummaryLog = LogInput & { practicedOn: string };

export type PathPoint = { day: string; value: number };

export type SummaryPath =
  | {
      kind: 'line';
      points: PathPoint[];
      target: number;
      lowerIsHarder: boolean;
      // The first day the goal was met in full, or null.
      reachedDay: string | null;
    }
  | {
      kind: 'days';
      // Every day of the month, in order.
      days: { day: string; practised: boolean }[];
      reachedDay: string | null;
    };

export function summaryPath(input: {
  goal: GoalNumber;
  startsOn: string;
  lowerIsHarder: boolean;
  unitCode: string | null;
  logs: SummaryLog[];
}): SummaryPath {
  const { goal, startsOn, lowerIsHarder, logs } = input;
  const sorted = [...logs].sort((a, b) => a.practicedOn.localeCompare(b.practicedOn));

  if (goal.metricType === 'streak' && goal.target != null) {
    const counted = [
      ...new Set(
        sorted
          .filter((log) => goal.conditions.every((code) => log.conditionsMet.includes(code)))
          .map((log) => log.practicedOn),
      ),
    ];
    const inARow = input.unitCode === 'days_in_a_row';
    const points: PathPoint[] = [];
    counted.forEach((day, i) => {
      const previous = points[i - 1];
      const value =
        inARow && previous && addDays(previous.day, 1) !== day ? 1 : (previous?.value ?? 0) + 1;
      points.push({ day, value });
    });
    const target = goal.target;
    return {
      kind: 'line',
      points,
      target,
      lowerIsHarder: false,
      reachedDay: points.find((point) => point.value >= target)?.day ?? null,
    };
  }

  if (goal.metricType !== 'done' && goal.metricType != null && goal.target != null) {
    const byDay = new Map<string, number>();
    for (const log of sorted) {
      if (log.value == null) continue;
      byDay.set(
        log.practicedOn,
        better(byDay.get(log.practicedOn) ?? null, log.value, lowerIsHarder)!,
      );
    }
    return {
      kind: 'line',
      points: [...byDay].map(([day, value]) => ({ day, value })),
      target: goal.target,
      lowerIsHarder,
      reachedDay: reachedOn(goal, lowerIsHarder, logs),
    };
  }

  const practised = new Set(logs.map((log) => log.practicedOn));
  return {
    kind: 'days',
    days: Array.from({ length: daysInMonth(startsOn) }, (_, i) => {
      const day = addDays(startsOn, i);
      return { day, practised: practised.has(day) };
    }),
    reachedDay: reachedOn(goal, lowerIsHarder, logs),
  };
}

// The best point on the line: the highest, or the lowest for a lower-is-harder unit.
export function bestPoint(points: PathPoint[], lowerIsHarder: boolean) {
  return points.reduce<PathPoint | null>(
    (best, point) =>
      best == null || better(best.value, point.value, lowerIsHarder) !== best.value ? point : best,
    null,
  );
}

// How far toward the goal the month got, 0 to 1, for the arc on the summary's ring.
export function pathProgress(path: SummaryPath) {
  if (path.reachedDay) return 1;
  if (path.kind === 'days') return 0;
  const best = bestPoint(path.points, path.lowerIsHarder);
  if (!best || best.value <= 0 || path.target <= 0) return 0;
  return Math.min(1, path.lowerIsHarder ? path.target / best.value : best.value / path.target);
}
