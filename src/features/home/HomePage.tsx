import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { goalSentence, localName } from '@/features/journey/goalText';
import { useJourneyStatus, useSkillLibrary } from '@/features/journey/journeySetup';
import { daysUntil, hasJourneyStarted, nextJourneyStart } from '@/domain/journeyStart';
import { useAppNow } from '@/shared/lib/clock';
import { Icon } from '@/shared/ui/Icon';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';
import styles from './HomePage.module.css';

// Placeholder: the real home screen is built in sprint 4. Until then one card shows where the first
// month stands (decisions of 10.11 and 12.11):
// - not confirmed yet: an invitation to set it up, with the days left to confirm it;
// - confirmed, before the 1st: the goal, which can still change;
// - from the 1st: the goal, locked; or an empty month if it was not confirmed in time.
export function HomePage() {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const { data: session } = useSession();
  const { data: status } = useJourneyStatus(session);
  const { data: library } = useSkillLibrary(session?.user.id);
  const appNow = useAppNow();

  if (!status) return <PlaceholderPage title={t('nav.home')} />;

  const { journey, timeZone } = status;
  const now = appNow();
  const startsOn = journey?.startsOn ?? nextJourneyStart(now, timeZone);
  const date = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { ...options, timeZone: 'UTC' }).format(
      new Date(`${startsOn}T00:00:00Z`),
    );
  const dayMonth = date({ day: 'numeric', month: 'long' });
  // The last day the goal can still change: the day before the 1st.
  const lastDay = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(new Date(`${startsOn}T00:00:00Z`).getTime() - 86_400_000));
  const month = date({ month: 'long' });
  const started = journey ? hasJourneyStarted(journey.startsOn, now, timeZone) : false;
  const station = journey?.station;
  const confirmed = Boolean(station?.confirmedAt);

  let sentence = '';
  if (station && library) {
    const skill = library.skills.find((s) => s.id === station.skillId);
    const challenge =
      station.challenge ??
      (skill
        ? ((language === 'he' ? skill.description_he : skill.description_en) ??
          localName(skill, language))
        : '');
    sentence = goalSentence(challenge, station, library.units, t, language);
  }

  let card;
  if (started && confirmed) {
    card = (
      <div className={styles.setup}>
        <h2 className={styles.title}>{t('home.setup.lockedTitle', { month })}</h2>
        <p className={styles.goal}>{sentence}</p>
        <p className={styles.badge}>
          <Icon name="lock" />
          {t('home.setup.locked', { date: dayMonth })}
        </p>
      </div>
    );
  } else if (started) {
    card = (
      <div className={styles.empty}>
        <p>{t('home.setup.empty', { month })}</p>
      </div>
    );
  } else if (confirmed) {
    card = (
      <div className={styles.setup}>
        <h2 className={styles.title}>{t('home.setup.readyTitle', { date: dayMonth })}</h2>
        <p className={styles.goal}>{sentence}</p>
        <p className={styles.note}>
          {t('home.setup.changeUntil', { until: lastDay, date: dayMonth })}
        </p>
        <Link to={paths.journeySetupGoal} className={styles.secondary}>
          {t('home.setup.change')}
        </Link>
      </div>
    );
  } else {
    card = (
      <div className={styles.setup}>
        <h2 className={styles.title}>{t('journeySetup.startsOn', { date: dayMonth })}</h2>
        <p>{t('home.setup.text')}</p>
        <p className={styles.badge}>
          <Icon name="calendar" />
          {t('home.setup.daysLeft', { month, count: daysUntil(startsOn, now, timeZone) })}
        </p>
        <Link to={paths.journeySetup} className={styles.primary}>
          {journey ? t('home.setup.continue') : t('home.setup.start')}
        </Link>
      </div>
    );
  }

  return <PlaceholderPage title={t('nav.home')}>{card}</PlaceholderPage>;
}
