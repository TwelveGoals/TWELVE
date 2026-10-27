import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: built in #13.
export function SignInPage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('auth.signIn')} />;
}
