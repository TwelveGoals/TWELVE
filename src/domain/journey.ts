import { addDays, monthEnd } from './practice';

// The journey page (#72): the state of each of the 12 stations, and the calendar of a month.

export type StationState =
  | 'reached'
  | 'missed'
  // The month has ended, its logging window is still open, and there is no result yet.
  | 'open'
  | 'current'
  | 'planned'
  // A month that started without a confirmed goal: counts as not reached (rule 7).
  | 'empty'
  // A future month whose challenge is not chosen yet.
  | 'notChosen';

export type StationFacts = {
  startsOn: string;
  skillId: string | null;
  confirmedAt: string | null;
  result: 'reached' | 'not_reached' | null;
};

// monthStart: the 1st of the current month in the user's time zone.
export function stationState(station: StationFacts, monthStart: string): StationState {
  if (station.result === 'reached') return 'reached';
  if (station.result === 'not_reached') return 'missed';
  if (station.startsOn === monthStart) return station.confirmedAt ? 'current' : 'empty';
  if (station.startsOn < monthStart) return station.confirmedAt ? 'open' : 'empty';
  return station.skillId ? 'planned' : 'notChosen';
}

// A month laid out Sunday to Saturday (the week of #67): blanks before the 1st, then its days.
export function calendarOf(startsOn: string) {
  const first = new Date(`${startsOn}T00:00:00Z`);
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return {
    blanks: first.getUTCDay(),
    days: Array.from(
      { length: days },
      (_, i) => `${startsOn.slice(0, 8)}${String(i + 1).padStart(2, '0')}`,
    ),
  };
}

// Which station to open first: this month's; before the journey the first; after it the last.
export function defaultMonth(
  months: { monthIndex: number; startsOn: string }[],
  monthStart: string,
) {
  if (months.length === 0) return null;
  const now = months.find((m) => m.startsOn === monthStart);
  if (now) return now.monthIndex;
  return monthStart < months[0]!.startsOn ? months[0]!.monthIndex : months.at(-1)!.monthIndex;
}

// The month summary (#120, decisions of 15.12): ready once the month has ended and its result is
// set. A reached goal is ready on the 1st; a goal not reached on the 2nd, when its logging window
// has closed (rule 4). A month without a confirmed goal (an empty month) has no summary.
export function summaryReady(station: StationFacts, today: string) {
  return (
    Boolean(station.confirmedAt) && station.result !== null && today > monthEnd(station.startsOn)
  );
}

// The days that end a month's summary week: the summary is offered on home until the 7th.
export function inSummaryWeek(today: string) {
  return Number(today.slice(8, 10)) <= 7;
}

// The week of each check-in that touches the month (weeks run Sunday to Saturday): its Sunday may
// fall in the month before, and the last week may end in the month after.
export function checkinWeeksOf(startsOn: string) {
  return { from: addDays(startsOn, -6), to: monthEnd(startsOn) };
}
