import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: the profile is built in sprint 6. On mobile, settings are reached from here.
export function ProfilePage() {
  const { t } = useTranslation();
  return (
    <PlaceholderPage title={t('nav.profile')}>
      <Link to={paths.settings}>{t('nav.settings')}</Link>
    </PlaceholderPage>
  );
}
