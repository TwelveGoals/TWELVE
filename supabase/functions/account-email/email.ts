// The account emails (#122): closing, restoring and the final deletion, in Hebrew or English.
// Pure, so it can be tested without Deno: index.ts sends what this builds. The look follows the
// auth templates in supabase/templates. Hebrew is neutral: it never assumes the reader's gender.

export type AccountEmailKind = 'closed' | 'restored' | 'deleted';
export type Language = 'he' | 'en';

export type AccountEmailInput = {
  kind: AccountEmailKind;
  language: Language;
  // When the account will be deleted (only for "closed").
  deleteOn: string | null;
  timeZone: string;
  siteUrl: string;
};

type Words = {
  subject: string;
  title: string;
  lines: string[];
  button: string | null;
  footer: string | null;
};

function words(kind: AccountEmailKind, language: Language, date: string): Words {
  if (language === 'en') {
    if (kind === 'closed')
      return {
        subject: 'Your Twelve account is closed',
        title: 'Your account is closed',
        lines: [
          `On ${date}, everything is permanently deleted: your journey, practice logs, check-ins and profile.`,
          'Until then, you can sign in to Twelve and restore it with one tap, just as it was.',
        ],
        button: 'Sign in to Twelve',
        footer: "If you didn't close your account, sign in, restore it and change your password.",
      };
    if (kind === 'restored')
      return {
        subject: 'Your Twelve account is restored',
        title: 'Welcome back',
        lines: ['Your account is restored, with everything just as it was. The journey goes on.'],
        button: 'Open Twelve',
        footer: null,
      };
    return {
      subject: 'Your Twelve account is deleted',
      title: 'Your account is deleted',
      lines: [
        'As you asked, your account and everything in it have been permanently deleted.',
        'Thank you for being part of Twelve. You are always welcome to start a new journey.',
      ],
      button: null,
      footer: null,
    };
  }

  if (kind === 'closed')
    return {
      subject: 'החשבון שלך ב-Twelve נסגר',
      title: 'החשבון נסגר',
      lines: [
        `ב-${date} כל המידע יימחק לצמיתות: המסע, האימונים, הצ'ק-אינים והפרופיל.`,
        'עד אז אפשר להיכנס ל-Twelve ולשחזר את החשבון בלחיצה אחת, בדיוק כמו שהיה.',
      ],
      button: 'כניסה ל-Twelve',
      footer: 'אם החשבון נסגר בלי ידיעתך, כדאי להיכנס, לשחזר אותו ולהחליף סיסמה.',
    };
  if (kind === 'restored')
    return {
      subject: 'החשבון שלך ב-Twelve שוחזר',
      title: 'ברוכים השבים',
      lines: ['החשבון שוחזר, וכל המידע נשאר בדיוק כמו שהיה. המסע ממשיך.'],
      button: 'ל-Twelve',
      footer: null,
    };
  return {
    subject: 'החשבון שלך ב-Twelve נמחק',
    title: 'החשבון נמחק',
    lines: [
      'כפי שביקשת, החשבון וכל המידע שבו נמחקו לצמיתות.',
      'תודה שהיית חלק מ-Twelve. תמיד אפשר לחזור ולהתחיל מסע חדש.',
    ],
    button: null,
    footer: null,
  };
}

function formatDate(deleteOn: string | null, language: Language, timeZone: string) {
  if (!deleteOn) return '';
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
  try {
    return new Intl.DateTimeFormat(language, { ...options, timeZone }).format(new Date(deleteOn));
  } catch {
    // An unknown time zone: the date in UTC is close enough.
    return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
      new Date(deleteOn),
    );
  }
}

export function accountEmail(input: AccountEmailInput) {
  const { kind, language, siteUrl } = input;
  const date = formatDate(input.deleteOn, language, input.timeZone);
  const w = words(kind, language, date);
  const link = kind === 'closed' ? `${siteUrl}/sign-in` : siteUrl;
  const dir = language === 'he' ? 'rtl' : 'ltr';
  const align = language === 'he' ? 'right' : 'left';

  const html = `<div dir="${dir}" lang="${language}" style="margin:0;padding:32px 16px;background:#f1ecff;font-family:Arial,Helvetica,sans-serif;color:#15132b;text-align:${align}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:24px">
    <tr><td style="padding:32px 28px">
      <p style="margin:0 0 20px;font-size:18px;font-weight:bold;color:#5b3fd9">Twelve</p>
      <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3">${w.title}</h1>
${w.lines.map((line) => `      <p style="margin:0 0 12px;font-size:16px;line-height:1.5;color:#3e3a5c">${line}</p>`).join('\n')}
${w.button ? `      <p style="margin:12px 0 24px"><a href="${link}" style="display:inline-block;padding:12px 24px;border-radius:16px;background:#5b3fd9;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none">${w.button}</a></p>\n` : ''}${w.footer ? `      <p style="margin:0;font-size:13px;line-height:1.5;color:#6b6790">${w.footer}</p>\n` : ''}    </td></tr>
  </table>
</div>`;

  const text = [
    w.title,
    '',
    ...w.lines,
    ...(w.button ? ['', `${w.button}: ${link}`] : []),
    ...(w.footer ? ['', w.footer] : []),
  ].join('\n');

  return { subject: w.subject, html, text };
}

// The request from the database, checked before anything is sent.
export function parseRequest(
  body: unknown,
): Omit<AccountEmailInput, 'siteUrl'> & { email: string } {
  const value = (body ?? {}) as Record<string, unknown>;
  const kind = value.kind;
  if (kind !== 'closed' && kind !== 'restored' && kind !== 'deleted') throw new Error('kind');
  const email = value.email;
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error('email');
  const language: Language = value.language === 'en' ? 'en' : 'he';
  const deleteOn = typeof value.deleteOn === 'string' ? value.deleteOn : null;
  if (kind === 'closed' && (!deleteOn || Number.isNaN(Date.parse(deleteOn))))
    throw new Error('deleteOn');
  const timeZone = typeof value.timeZone === 'string' ? value.timeZone : 'UTC';
  return { kind, email, language, deleteOn, timeZone };
}
