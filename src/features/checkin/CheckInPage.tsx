import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: the weekly check-in screen is built in #71. Home links here while a week is open.
export function CheckInPage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('home.checkin.title')} />;
}
