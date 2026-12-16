import { accountEmail, parseRequest } from './email';

// The account emails (#122): the words in each language, and the request from the database.

const base = { timeZone: 'Asia/Jerusalem', siteUrl: 'https://twelvegoals.app' };

describe('the account emails (#122)', () => {
  it('says when a closed account will be deleted, in the user time zone, with a way back', () => {
    const email = accountEmail({
      ...base,
      kind: 'closed',
      language: 'en',
      deleteOn: '2027-01-14T23:30:00Z',
    });
    expect(email.subject).toBe('Your Twelve account is closed');
    // 23:30 UTC is already 15 January in Jerusalem.
    expect(email.text).toContain('On January 15, 2027, everything is permanently deleted');
    expect(email.html).toContain('href="https://twelvegoals.app/sign-in"');
    expect(email.html).toContain('dir="ltr"');
  });

  it('writes Hebrew right to left', () => {
    const email = accountEmail({
      ...base,
      kind: 'closed',
      language: 'he',
      deleteOn: '2027-01-14T23:30:00Z',
    });
    expect(email.subject).toBe('החשבון שלך ב-Twelve נסגר');
    expect(email.text).toContain('ב-15 בינואר 2027 כל המידע יימחק לצמיתות');
    expect(email.html).toContain('dir="rtl"');
  });

  it('has no link once the account is deleted', () => {
    const email = accountEmail({ ...base, kind: 'deleted', language: 'en', deleteOn: null });
    expect(email.subject).toBe('Your Twelve account is deleted');
    expect(email.html).not.toContain('href=');
  });

  it('welcomes back a restored account', () => {
    const email = accountEmail({ ...base, kind: 'restored', language: 'he', deleteOn: null });
    expect(email.subject).toBe('החשבון שלך ב-Twelve שוחזר');
    expect(email.html).toContain('href="https://twelvegoals.app"');
  });

  it('checks the request before anything is sent', () => {
    expect(
      parseRequest({
        kind: 'deleted',
        email: 'ana@example.com',
        language: 'en',
        timeZone: 'UTC',
        deleteOn: null,
      }),
    ).toEqual({
      kind: 'deleted',
      email: 'ana@example.com',
      language: 'en',
      timeZone: 'UTC',
      deleteOn: null,
    });
    expect(() => parseRequest({ kind: 'other', email: 'ana@example.com' })).toThrow('kind');
    expect(() => parseRequest({ kind: 'deleted', email: 'not an address' })).toThrow('email');
    expect(() => parseRequest({ kind: 'closed', email: 'ana@example.com' })).toThrow('deleteOn');
    expect(parseRequest({ kind: 'restored', email: 'a@b.co', language: 'fr' }).language).toBe('he');
  });
});
