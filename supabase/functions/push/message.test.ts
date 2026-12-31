import en from '@/locales/en.json';
import he from '@/locales/he.json';
import { parseRequest, pushMessage, PUSH_TYPES } from './message';

// Phone notifications (#73): the words in each language, the links, and the request from the
// database.

const device = { endpoint: 'https://push.example/a', p256dh: 'p', auth: 'a' };

describe('phone notifications (#73)', () => {
  it('names the month in the user language and leads to choosing its challenge', () => {
    const message = pushMessage('empty_month_3', { month: '2027-02-01' }, 'en');
    expect(message.body).toBe('February starts in 3 days. A goal set now locks on the 1st.');
    expect(message.url).toBe('/journey/setup');
    expect(message.dir).toBe('ltr');
  });

  it('speaks Hebrew from right to left', () => {
    const message = pushMessage('log_on_time', { month: '2027-01-01' }, 'he');
    expect(message.body).toBe('ינואר נגמר בעוד יומיים. אימון שלא תועד לא נספר ביעד.');
    expect(message.dir).toBe('rtl');
    expect(message.url).toBe('/log');
  });

  it('opens the month summary by its index', () => {
    expect(pushMessage('month_summary', { month: '2027-01-01', index: 1 }, 'en').url).toBe(
      '/journey/month/1',
    );
    expect(pushMessage('month_summary', {}, 'en').url).toBe('/journey');
  });

  it('uses the same words as the bell', () => {
    for (const type of PUSH_TYPES) {
      const params = { month: '2027-02-01', name: 'Juggling' };
      const bell = (words: string, language: 'he' | 'en') =>
        words
          .replace(
            '{{month}}',
            new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(
              new Date(Date.UTC(2027, 1, 1)),
            ),
          )
          .replace('{{name}}', 'Juggling');
      expect(pushMessage(type, params, 'en').body).toBe(bell(en.bell.types[type], 'en'));
      expect(pushMessage(type, params, 'he').body).toBe(bell(he.bell.types[type], 'he'));
    }
  });

  it('accepts only what the database sends', () => {
    const good = { type: 'checkin_open', params: {}, language: 'he', subscriptions: [device] };
    expect(parseRequest(good).language).toBe('he');
    expect(parseRequest({ ...good, language: 'fr' }).language).toBe('en');
    expect(() => parseRequest({ ...good, type: 'chat' })).toThrow();
    expect(() => parseRequest({ ...good, subscriptions: [] })).toThrow();
    expect(() =>
      parseRequest({ ...good, subscriptions: [{ ...device, endpoint: 'http://x' }] }),
    ).toThrow();
    expect(() => parseRequest(null)).toThrow();
  });
});
