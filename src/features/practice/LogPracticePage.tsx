import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: practice logging is built in sprint 4.
export function LogPracticePage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('nav.logPractice')} />;
}
