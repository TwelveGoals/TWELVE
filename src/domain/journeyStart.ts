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

// Whole days from today, in the user's time zone, until a date (YYYY-MM-DD). 1 = tomorrow.
export function daysUntil(date: string, now: Date, timeZone: string) {
  const today = Date.parse(`${localDate(now, timeZone)}T00:00:00Z`);
  return Math.round((Date.parse(`${date}T00:00:00Z`) - today) / 86_400_000);
}

// The moment a day begins (00:00) in a time zone, such as the lock on the 1st of the month.
export function startOfDay(date: string, timeZone: string) {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const guess = Date.UTC(year, month - 1, day);
  // How far the zone's clock is from UTC at that moment, then the same for the corrected moment
  // (they differ only when the clocks change that night).
  const offset = (at: number) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    }).formatToParts(at);
    const part = (type: string) => Number(parts.find((p) => p.type === type)!.value);
    const asUtc = Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
      part('second'),
    );
    return asUtc - at;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}
