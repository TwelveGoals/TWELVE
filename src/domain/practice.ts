// Practice logging (#69): the rules behind the log screen. The database decides the month's result
// (#67); these mirror it so the screen can answer at once while the user is still typing.

export type GoalNumber = {
  metricType: string | null;
  target: number | null;
  conditions: string[];
};

export type LogInput = {
  value: number | null;
  done: boolean;
  conditionsMet: string[];
};

// Whether a measured value reaches the goal's number. "Lower is harder" units, such as time to
// finish, reach it at or under the target; every other unit at or over it.
export function meetsNumber(value: number, target: number, lowerIsHarder: boolean) {
  return lowerIsHarder ? value <= target : value >= target;
}

// Whether one session meets the whole goal: the number (or "I did it") and every condition.
// A streak is counted by the database from the days, never from one session.
export function meetsGoal(goal: GoalNumber, lowerIsHarder: boolean, log: LogInput) {
  if (!goal.conditions.every((code) => log.conditionsMet.includes(code))) return false;
  if (goal.metricType === 'done') return log.done;
  if (goal.metricType === 'streak' || goal.target == null || log.value == null) return false;
  return meetsNumber(log.value, goal.target, lowerIsHarder);
}

// How far a value is from the goal's number, always positive; 0 once it is reached.
export function gapToTarget(value: number, target: number, lowerIsHarder: boolean) {
  return Math.max(0, lowerIsHarder ? value - target : target - value);
}

// The better of two values for the goal, or the only one there is.
export function better(a: number | null, b: number | null, lowerIsHarder: boolean) {
  if (a == null) return b;
  if (b == null) return a;
  return lowerIsHarder ? Math.min(a, b) : Math.max(a, b);
}

// The best measured value among the month's logs, or null before the first measurement.
export function bestValue(values: (number | null)[], lowerIsHarder: boolean) {
  return values.reduce<number | null>((best, value) => better(best, value, lowerIsHarder), null);
}

// Dates as YYYY-MM-DD, counted in whole days (UTC arithmetic, so no clock change can shift them).
export function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

// The Sunday that starts a date's week (weeks run Sunday to Saturday, decision of 16.11).
export function weekStart(date: string) {
  return addDays(date, -new Date(`${date}T00:00:00Z`).getUTCDay());
}

// Sessions logged in the week of a given day. Each log is a session, even two on the same day.
export function sessionsInWeek(days: string[], today: string) {
  const start = weekStart(today);
  const end = addDays(start, 6);
  return days.filter((day) => day >= start && day <= end).length;
}

// The last day of a station's month.
export function monthEnd(startsOn: string) {
  const start = new Date(`${startsOn}T00:00:00Z`);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0))
    .toISOString()
    .slice(0, 10);
}

// The days a session can still be logged for: from the 1st of the station's month up to today,
// while the window is open (until the end of the day after the month ends, rule 4). Newest first.
export function loggableDays(startsOn: string, today: string) {
  const end = monthEnd(startsOn);
  if (today < startsOn || today > addDays(end, 1)) return [];
  const last = today < end ? today : end;
  const days: string[] = [];
  for (let day = last; day >= startsOn; day = addDays(day, -1)) days.push(day);
  return days;
}

export type Moment = 'reached' | 'record' | 'week' | null;

// What to celebrate after a save, the biggest first: the goal reached for the first time, a new
// best for the month, or the week's plan just completed. Everything else gets the quiet moment.
export function momentAfterLog(input: {
  reachedBefore: boolean;
  meetsGoal: boolean;
  value: number | null;
  previousBest: number | null;
  lowerIsHarder: boolean;
  sessionsBefore: number;
  sessionsPerWeek: number | null;
}): Moment {
  const { value, previousBest, lowerIsHarder } = input;
  if (input.meetsGoal && !input.reachedBefore) return 'reached';
  if (
    !input.reachedBefore &&
    value != null &&
    previousBest != null &&
    better(value, previousBest, lowerIsHarder) === value &&
    value !== previousBest
  )
    return 'record';
  if (input.sessionsPerWeek && input.sessionsBefore + 1 === input.sessionsPerWeek) return 'week';
  return null;
}

// Time and duration goals are entered as two parts on wheels: minutes and seconds, or hours and
// minutes for an hours unit. The value is stored in the goal's own unit.
export type ClockUnit = 'seconds' | 'minutes' | 'hours';

export function toClock(value: number, unit: ClockUnit): [number, number] {
  const total = Math.round(unit === 'seconds' ? value : value * 60);
  // seconds and minutes units: [minutes, seconds]; hours: [hours, minutes]
  return [Math.floor(total / 60), total % 60];
}

export function fromClock(major: number, minor: number, unit: ClockUnit) {
  const total = major * 60 + minor;
  return unit === 'seconds' ? total : Math.round((total / 60) * 10000) / 10000;
}

// Home (#70) ---------------------------------------------------------------------------------

// Days counted for a streak goal: the longest run of days in a row, or the days in total. Only
// days with a log that met every condition count (as in the database, #67).
export function streakDays(days: string[], inARow: boolean) {
  const unique = [...new Set(days)].sort();
  if (!inARow) return unique.length;
  let longest = 0;
  let run = 0;
  unique.forEach((day, i) => {
    run = i > 0 && addDays(unique[i - 1]!, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return longest;
}

// How far the month's best is toward the goal, from 0 to 1, for the ring on home. A lower-is-harder
// goal (time to finish) fills as the best comes down: the target divided by the best.
export function goalProgress(input: {
  metricType: string | null;
  target: number | null;
  lowerIsHarder: boolean;
  best: number | null;
  reached: boolean;
}) {
  const { target, best } = input;
  if (input.reached) return 1;
  if (input.metricType === 'done' || !target || best == null || best <= 0) return 0;
  return Math.min(1, input.lowerIsHarder ? target / best : best / target);
}

// Days left in the station's month after today; 0 on its last day.
export function daysLeft(startsOn: string, today: string) {
  const end = new Date(`${monthEnd(startsOn)}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((end - new Date(`${today}T00:00:00Z`).getTime()) / 86_400_000));
}

// The practice hours planned for the whole month: sessions a week x minutes, over its days.
export function plannedHours(startsOn: string, sessionsPerWeek: number, minutesPerSession: number) {
  const days = Number(monthEnd(startsOn).slice(8, 10));
  return (sessionsPerWeek * minutesPerSession * days) / 7 / 60;
}

// The week whose check-in is open today, by its Sunday: from its Thursday to the end of its
// Saturday (Miri and Odelya, 22.11, #86). Null from Sunday to Wednesday.
export function openCheckinWeek(today: string) {
  const day = new Date(`${today}T00:00:00Z`).getUTCDay();
  return day >= 4 ? weekStart(today) : null;
}

// Whether a week has a check-in: the journey had started by its Wednesday (Miri, 1.1.2027). A
// journey that starts on a Thursday or later has its first check-in in the next, full week.
export function weekHasCheckin(week: string, journeyStartsOn: string | null) {
  return journeyStartsOn != null && addDays(week, 3) >= journeyStartsOn;
}

// Home as in Miri's demo 5 (18.11) ------------------------------------------------------------

// The days of a station's month, 28 to 31.
export function daysInMonth(startsOn: string) {
  return Number(monthEnd(startsOn).slice(8, 10));
}

// The first day a log met the whole goal, or null. Sessions after it are a bonus.
export function reachedOn(
  goal: GoalNumber,
  lowerIsHarder: boolean,
  logs: (LogInput & { practicedOn: string })[],
) {
  const days = logs
    .filter((log) => meetsGoal(goal, lowerIsHarder, log))
    .map((log) => log.practicedOn)
    .sort();
  return days[0] ?? null;
}

// How far along the road from the month's first result to the goal the best one is, 0 to 1.
export function roadProgress(first: number, best: number, target: number, lowerIsHarder: boolean) {
  if (meetsNumber(best, target, lowerIsHarder)) return 1;
  const span = lowerIsHarder ? first - target : target - first;
  if (span <= 0) return 0;
  const gone = lowerIsHarder ? first - best : best - first;
  return Math.min(1, Math.max(0, gone / span));
}
