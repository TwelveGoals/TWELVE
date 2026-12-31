// Phone notifications (#73): the words of each notification and where a tap leads, in Hebrew or
// English. Pure, so it can be tested without Deno: index.ts sends what this builds. The words are the
// bell's (src/locales, bell.types) and the links the bell's (notificationLink); keep them in step.
// Hebrew is neutral: it never assumes the reader's gender, as in the account emails.

export type Language = 'he' | 'en';

export const PUSH_TYPES = [
  'checkin_open',
  'empty_month_7',
  'empty_month_3',
  'empty_month_1',
  'log_on_time',
  'month_summary',
  'skill_suggested',
] as const;
export type PushType = (typeof PUSH_TYPES)[number];

export type Subscription = { endpoint: string; p256dh: string; auth: string };

export type PushRequest = {
  type: PushType;
  params: Record<string, unknown>;
  language: Language;
  subscriptions: Subscription[];
};

// What the service worker shows (public/sw.js).
export type PushMessage = {
  title: string;
  body: string;
  url: string;
  tag: string;
  lang: Language;
  dir: 'rtl' | 'ltr';
};

const WORDS: Record<Language, Record<PushType, string>> = {
  en: {
    checkin_open: "This week's check-in is open until Saturday night. How did the week go?",
    empty_month_7: '{{month}} starts in a week and has no goal yet. Pick a skill?',
    empty_month_3: '{{month}} starts in 3 days. A goal set now locks on the 1st.',
    empty_month_1:
      '{{month}} starts tomorrow. Without a confirmed goal by tonight, it stays empty.',
    log_on_time:
      "{{month}} ends in 2 days. A session that isn't logged doesn't count toward the goal.",
    month_summary: "{{month}}'s summary is ready. A look back at the month.",
    skill_suggested: 'New skill suggestion: {{name}}. Waiting in the admin screen.',
  },
  he: {
    checkin_open: "הצ'ק-אין השבועי פתוח עד מוצאי שבת. איך היה השבוע?",
    empty_month_7: '{{month}} מתחיל בעוד שבוע, ועדיין אין לו יעד. בוחרים מיומנות?',
    empty_month_3: 'עוד 3 ימים מתחיל {{month}}. יעד שנקבע עכשיו ננעל ב-1 לחודש.',
    empty_month_1: 'מחר מתחיל {{month}}. בלי יעד מאושר עד הלילה, החודש יישאר ריק.',
    log_on_time: '{{month}} נגמר בעוד יומיים. אימון שלא תועד לא נספר ביעד.',
    month_summary: 'הסיכום של {{month}} מוכן. מבט אחורה על החודש.',
    skill_suggested: 'הצעה חדשה למיומנות: {{name}}. מחכה במסך הניהול.',
  },
};

// "2027-02-01" as the month's name in the language.
function monthName(params: Record<string, unknown>, language: Language) {
  const month = typeof params.month === 'string' ? params.month : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(month)) return '';
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y!, m! - 1, 1)),
  );
}

function link(type: PushType, params: Record<string, unknown>) {
  switch (type) {
    case 'month_summary':
      return typeof params.index === 'number' && Number.isInteger(params.index)
        ? `/journey/month/${params.index}`
        : '/journey';
    case 'checkin_open':
      return '/check-in';
    case 'log_on_time':
      return '/log';
    case 'skill_suggested':
      return '/admin';
    default:
      return '/journey/setup';
  }
}

export function pushMessage(type: PushType, params: Record<string, unknown>, language: Language) {
  const name = typeof params.name === 'string' ? params.name.slice(0, 80) : '';
  const body = WORDS[language][type]
    .replace('{{month}}', monthName(params, language))
    .replace('{{name}}', name);
  return {
    title: 'Twelve',
    body,
    url: link(type, params),
    // One notification per kind on the device: a newer one replaces the older.
    tag: type,
    lang: language,
    dir: language === 'he' ? 'rtl' : 'ltr',
  } satisfies PushMessage;
}

function isSubscription(value: unknown): value is Subscription {
  const s = value as Subscription;
  return (
    typeof s === 'object' &&
    s !== null &&
    typeof s.endpoint === 'string' &&
    s.endpoint.startsWith('https://') &&
    typeof s.p256dh === 'string' &&
    typeof s.auth === 'string'
  );
}

// The body the database sends (private.push_notification). Throws on anything else.
export function parseRequest(value: unknown): PushRequest {
  const input = value as Record<string, unknown>;
  if (typeof input !== 'object' || input === null) throw new Error('Not an object');
  const type = input.type as PushType;
  if (!PUSH_TYPES.includes(type)) throw new Error('Unknown type');
  const params = input.params;
  if (typeof params !== 'object' || params === null || Array.isArray(params)) {
    throw new Error('Bad params');
  }
  const subscriptions = input.subscriptions;
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
    throw new Error('No subscriptions');
  }
  if (!subscriptions.every(isSubscription)) throw new Error('Bad subscription');
  return {
    type,
    params: params as Record<string, unknown>,
    language: input.language === 'he' ? 'he' : 'en',
    subscriptions,
  };
}
