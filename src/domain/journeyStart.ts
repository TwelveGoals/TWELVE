// When a journey starts, for display. The database sets the real date when the journey is created
// (rule 1, #49); this shows the same date before that, and tells whether a journey has begun.

// The calendar date at a moment in a time zone, as YYYY-MM-DD.
export function localDate(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

// The 1st of the month after "now" in the user's time zone, as YYYY-MM-DD.
export function nextJourneyStart(now: Date, timeZone: string) {
  const [year, month] = localDate(now, timeZone).split('-').map(Number) as [number, number];
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  return `${next.year}-${String(next.month).padStart(2, '0')}-01`;
}

// True from the first day of the journey, in the user's time zone.
export function hasJourneyStarted(startsOn: string, now: Date, timeZone: string) {
  return localDate(now, timeZone) >= startsOn;
}
