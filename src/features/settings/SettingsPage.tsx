import { useTranslation } from 'react-i18next';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { FeedbackCard } from '@/features/feedback/FeedbackCard';
import { LanguageSwitch } from '@/shared/ui/LanguageSwitch';
import { PlaceholderPage } from '@/shared/ui/PlaceholderPage';
import { ThemeChoice } from '@/shared/ui/ThemeChoice';
import styles from './SettingsPage.module.css';

// Placeholder: full settings are built in sprint 6 (#94). The language, light or dark, and sign-out
// live here until then, with feedback to the developers (#91).
export function SettingsPage() {
  const { t } = useTranslation();
  return (
    <div className={styles.page} data-layout="wide">
      <PlaceholderPage title={t('nav.settings')}>
        <LanguageSwitch />
        <ThemeChoice />
        <SignOutButton />
      </PlaceholderPage>
      <FeedbackCard />
    </div>
  );
}
