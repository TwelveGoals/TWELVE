import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { useJourneyStatus } from '@/features/journey/journeySetup';
import { nextJourneyStart } from '@/domain/journeyStart';
import { useAppNow } from '@/shared/lib/clock';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';
import styles from './HomePage.module.css';

// Placeholder: the real home screen is built in sprint 4. Until the first month's goal is confirmed,
// it invites the user to set up her journey (decision of 10.11).
export function HomePage() {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const { data: status } = useJourneyStatus(session);
  const appNow = useAppNow();

  const needsSetup = status && !status.journey?.station.confirmedAt;
  const startsOn =
    status && (status.journey?.startsOn ?? nextJourneyStart(appNow(), status.timeZone));

  return (
    <PlaceholderPage title={t('nav.home')}>
      {needsSetup && startsOn && (
        <div className={styles.setup}>
          <h2 className={styles.title}>
            {t('journeySetup.startsOn', {
              date: new Intl.DateTimeFormat(i18n.language, {
                day: 'numeric',
                month: 'long',
                timeZone: 'UTC',
              }).format(new Date(`${startsOn}T00:00:00Z`)),
            })}
          </h2>
          <p>{t('home.setup.text')}</p>
          <Link to={paths.journeySetup} className={styles.primary}>
            {status.journey ? t('home.setup.continue') : t('home.setup.start')}
          </Link>
        </div>
      )}
    </PlaceholderPage>
  );
}
