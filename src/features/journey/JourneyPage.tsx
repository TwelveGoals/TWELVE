import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: the journey timeline is built in sprint 4.
export function JourneyPage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('nav.journey')} />;
}
