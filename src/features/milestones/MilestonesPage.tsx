import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: the milestone feed is built in sprint 6.
export function MilestonesPage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('nav.milestones')} />;
}
