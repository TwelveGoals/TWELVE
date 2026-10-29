import { useTranslation } from 'react-i18next';
import styles from './AuthForm.module.css';

// Placeholder until the terms and privacy policy are written (before launch, DECISIONS.md section 8).
export function TermsPage() {
  const { t } = useTranslation();

  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{t('auth.terms.title')}</h1>
      <p className={styles.muted}>{t('auth.terms.draft')}</p>
    </section>
  );
}
