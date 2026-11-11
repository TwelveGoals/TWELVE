import { hasJourneyStarted, localDate, nextJourneyStart } from './journeyStart';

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
