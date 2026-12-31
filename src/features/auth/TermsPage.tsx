import { useTranslation } from 'react-i18next';
import { TERMS_PUBLISHED_ON } from './terms';
import styles from './TermsPage.module.css';

// The terms of use and the privacy policy (#100, decisions of 29.11; launch version 30.12). The text lives
// in the locale files, so the translation check keeps Hebrew and English section for section. The
// order of the sections lives here. Not yet reviewed by a lawyer (planned after launch).
const MAIL = 'team@twelvegoals.app';

const TERMS = [
  'what',
  'early',
  'account',
  'content',
  'lock',
  'fair',
  'health',
  'delete',
  'liability',
  'changes',
  'law',
  'contact',
] as const;

const PRIVACY = [
  'collect',
  'why',
  'providers',
  'who',
  'keep',
  'rights',
  'storage',
  'changes',
] as const;
const LISTS = {
  collect: ['account', 'prefs', 'entered', 'terms'],
  providers: ['supabase', 'cloudflare', 'resend', 'sentry', 'google'],
} as const;

export function TermsPage() {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${TERMS_PUBLISHED_ON}T00:00:00Z`));
  // Plain text with the contact address put in; the address stays left to right in Hebrew.
  const text = (key: string) => {
    const [before, after] = t(key as 'legal.title', { mail: '\u0000' }).split('\u0000');
    return after === undefined ? (
      before
    ) : (
      <>
        {before}
        <a href={`mailto:${MAIL}`} dir="ltr">
          {MAIL}
        </a>
        {after}
      </>
    );
  };

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{t('legal.title')}</h1>
        <p className={styles.muted}>{t('legal.updated', { date })}</p>
        <p className={styles.note}>{t('legal.notice')}</p>
        <nav aria-label={t('legal.contents')} className={styles.contents}>
          <a href="#terms">{t('legal.terms.title')}</a>
          <a href="#privacy">{t('legal.privacy.title')}</a>
        </nav>
      </header>

      <section
        id="terms"
        aria-labelledby="terms-title"
        className={`${styles.part} ${styles.terms}`}
      >
        <h2 id="terms-title" className={styles.partTitle}>
          {t('legal.terms.title')}
        </h2>
        <ol className={styles.sections}>
          {TERMS.map((key) => (
            <li key={key}>
              <h3 className={styles.sectionTitle}>{t(`legal.terms.${key}.title`)}</h3>
              <p>{text(`legal.terms.${key}.body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        id="privacy"
        aria-labelledby="privacy-title"
        className={`${styles.part} ${styles.privacy}`}
      >
        <h2 id="privacy-title" className={styles.partTitle}>
          {t('legal.privacy.title')}
        </h2>
        <ol className={styles.sections}>
          {PRIVACY.map((key) => (
            <li key={key}>
              <h3 className={styles.sectionTitle}>{t(`legal.privacy.${key}.title`)}</h3>
              {key === 'collect' || key === 'providers' ? (
                <ul className={styles.items}>
                  {LISTS[key].map((item) => (
                    <li key={item}>{t(`legal.privacy.${key}.items.${item}` as 'legal.title')}</li>
                  ))}
                </ul>
              ) : (
                <p>{text(`legal.privacy.${key}.body`)}</p>
              )}
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
