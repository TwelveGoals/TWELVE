import { useTranslation } from 'react-i18next';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { LanguageSwitch } from '@/shared/ui/LanguageSwitch';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';

// Placeholder: full settings are built in sprint 5. The language switch and sign-out live here until then.
export function SettingsPage() {
  const { t } = useTranslation();
  return (
    <PlaceholderPage title={t('nav.settings')}>
      <LanguageSwitch />
      <SignOutButton />
    </PlaceholderPage>
  );
}
