import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import styles from './JourneySetup.module.css';

// Placeholder for journey setup step 3 (#53), so step 2 can be tried end to end.
export function ConfirmStepPage() {
  const { t } = useTranslation();

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <Link to={paths.journeySetupGoal} className={styles.later}>
          {t('journeySetup.back')}
        </Link>
        <span className={styles.step}>{t('journeySetup.step', { step: 3, total: 3 })}</span>
      </div>
      <h1 className={styles.title}>{t('journeySetup.confirm.title')}</h1>
      <p className={styles.muted}>{t('placeholder.comingSoon')}</p>
    </section>
  );
}
