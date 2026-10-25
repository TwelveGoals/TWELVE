import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: the real home screen is built in sprint 4.
export function HomePage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('nav.home')} />;
}
