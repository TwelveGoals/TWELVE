import {
  daysUntil,
  hasJourneyStarted,
  localDate,
  nextJourneyStart,
  startOfDay,
} from './journeyStart';

describe('journey start', () => {
  it('is the 1st of next month, even mid-month', () => {
    expect(nextJourneyStart(new Date('2026-11-15T12:00:00Z'), 'Asia/Jerusalem')).toBe('2026-12-01');
  });

  it('follows the user time zone at the end of the month', () => {
    // 22:30 UTC on 30 November is already 00:30 on 1 December in Jerusalem.
    const now = new Date('2026-11-30T22:30:00Z');
    expect(nextJourneyStart(now, 'UTC')).toBe('2026-12-01');
    expect(nextJourneyStart(now, 'Asia/Jerusalem')).toBe('2027-01-01');
  });

  it('moves to January after December', () => {
    expect(nextJourneyStart(new Date('2026-12-10T12:00:00Z'), 'UTC')).toBe('2027-01-01');
  });

  it('has begun from its first day, in the user time zone', () => {
    const now = new Date('2026-11-30T22:30:00Z');
    expect(localDate(now, 'Asia/Jerusalem')).toBe('2026-12-01');
    expect(hasJourneyStarted('2026-12-01', now, 'Asia/Jerusalem')).toBe(true);
    expect(hasJourneyStarted('2026-12-01', now, 'UTC')).toBe(false);
  });
});

describe('days until the journey starts', () => {
  it('counts whole days in the user time zone', () => {
    const now = new Date('2026-11-24T22:30:00Z');
    // Already 25 November in Jerusalem, still the 24th in UTC.
    expect(daysUntil('2026-12-01', now, 'Asia/Jerusalem')).toBe(6);
    expect(daysUntil('2026-12-01', now, 'UTC')).toBe(7);
  });

  it('is 1 on the last day and 0 on the day itself', () => {
    expect(daysUntil('2026-12-01', new Date('2026-11-30T12:00:00Z'), 'UTC')).toBe(1);
    expect(daysUntil('2026-12-01', new Date('2026-12-01T12:00:00Z'), 'UTC')).toBe(0);
  });
});

describe('the start of a day in a time zone', () => {
  it('is midnight there, as a moment', () => {
    expect(startOfDay('2026-12-01', 'Asia/Jerusalem').toISOString()).toBe(
      '2026-11-30T22:00:00.000Z',
    );
    expect(startOfDay('2026-12-01', 'UTC').toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(startOfDay('2027-07-01', 'America/New_York').toISOString()).toBe(
      '2027-07-01T04:00:00.000Z',
    );
  });
});
