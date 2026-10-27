import { useTranslation } from 'react-i18next';
import { supabase } from '@/shared/lib/supabase';
import styles from './SignOutButton.module.css';

// Signs out this device only. The session listener clears the cache and the guard redirects.
export function SignOutButton() {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className={styles.button}
      onClick={() => void supabase.auth.signOut({ scope: 'local' })}
    >
      {t('auth.signOut')}
    </button>
  );
}
