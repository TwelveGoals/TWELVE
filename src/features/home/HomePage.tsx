import { useTranslation } from 'react-i18next';
import styles from './HomePage.module.css';

// Placeholder: the real home screen is built in phase 2. It only shows that tokens, fonts and i18n load.
export function HomePage() {
  const { t } = useTranslation();

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>{t('app.name')}</h1>
      <div className={styles.card}>
        <span className={`num ${styles.number}`}>12 / 12</span>
      </div>
    </section>
  );
}
