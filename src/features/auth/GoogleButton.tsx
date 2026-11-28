import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/shared/lib/supabase';
import { authErrorKey, emailRedirectUrl, type AuthErrorKey } from './authErrors';
import styles from './AuthForm.module.css';

// Google's four-colour "G", as its branding guidelines require next to "Continue with Google".
function GoogleLogo() {
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.96 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A8.65 8.65 0 0 0 9 0 9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}

// Same button on sign-up and sign-in: Google creates the account if there is none.
// Terms, language and time zone are completed after the first sign-in (decision in #17).
export function GoogleButton() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<'idle' | 'redirecting' | AuthErrorKey>('idle');

  async function continueWithGoogle() {
    if (status === 'redirecting') return;
    setStatus('redirecting');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: emailRedirectUrl() },
    });
    // On success the browser is already on its way to Google.
    if (error) setStatus(authErrorKey(error));
  }

  return (
    <>
      <button
        type="button"
        className={styles.google}
        aria-busy={status === 'redirecting' || undefined}
        onClick={() => void continueWithGoogle()}
      >
        <GoogleLogo />
        {t('auth.google')}
      </button>
      {status !== 'idle' && status !== 'redirecting' && (
        <p role="alert" className={styles.alert}>
          {t(status)}
        </p>
      )}
      <p className={styles.divider}>{t('auth.or')}</p>
    </>
  );
}
