import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';
import styles from '@/features/settings/SettingsPage.module.css';
import { InviteCard } from './InviteCard';

// Placeholder: the profile is built in sprint 6. On mobile, settings are reached from here.
// Inviting friends lives here from #91.
export function ProfilePage() {
  const { t } = useTranslation();
  return (
    <div className={styles.page} data-layout="wide">
      <PlaceholderPage title={t('nav.profile')}>
        <Link to={paths.settings}>{t('nav.settings')}</Link>
      </PlaceholderPage>
      <InviteCard />
    </div>
  );
}
