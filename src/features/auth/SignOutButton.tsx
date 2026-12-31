import { useTranslation } from 'react-i18next';
import { turnOffPush } from '@/features/notifications/push';
import { supabase } from '@/shared/lib/supabase';
import styles from './SignOutButton.module.css';

// Signs out this device only. The session listener clears the cache and the guard redirects.
// First this device stops getting phone notifications (#73), so the next person on it gets none of
// hers; that never holds the sign-out back.
export function SignOutButton() {
  const { t } = useTranslation();

  const signOut = async () => {
    await turnOffPush().catch(() => undefined);
    await supabase.auth.signOut({ scope: 'local' });
  };

  return (
    <button type="button" className={styles.button} onClick={() => void signOut()}>
      {t('auth.signOut')}
    </button>
  );
}
