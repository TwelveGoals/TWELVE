import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { paths } from '@/app/paths';
import { supabase } from '@/shared/lib/supabase';
import { authErrorKey, emailRedirectUrl, type AuthErrorKey } from './authErrors';
import styles from './AuthForm.module.css';
import { useSession } from './session';

type ResendStatus = 'idle' | 'sending' | 'sent' | AuthErrorKey;

function emailFromState(state: unknown) {
  if (typeof state === 'object' && state !== null && 'email' in state) {
    return typeof state.email === 'string' ? state.email : undefined;
  }
  return undefined;
}

// Shown after sign-up, after signing in with an unverified email, and by the guard.
// The app stays closed until the link in the email is opened.
export function VerifyEmailPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const { data: session } = useSession();
  const email = emailFromState(location.state) ?? session?.user.email;
  const [status, setStatus] = useState<ResendStatus>('idle');

  async function resend(address: string) {
    if (status === 'sending') return;
    setStatus('sending');
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: address,
      options: { emailRedirectTo: emailRedirectUrl() },
    });
    setStatus(error ? authErrorKey(error) : 'sent');
  }

  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{t('auth.verifyEmail')}</h1>
      <p>
        {email ? (
          <Trans
            i18nKey="auth.verify.sentTo"
            values={{ email }}
            components={{ email: <bdi className={styles.email} /> }}
          />
        ) : (
          t('auth.verify.sent')
        )}
      </p>
      {email && <p className={styles.muted}>{t('auth.verify.notArrived')}</p>}
      {status === 'sent' && (
        <p role="status" className={styles.success}>
          {t('auth.verify.resent')}
        </p>
      )}
      {status !== 'idle' && status !== 'sending' && status !== 'sent' && (
        <p role="alert" className={styles.alert}>
          {t(status)}
        </p>
      )}
      {email && (
        <button
          type="button"
          className={styles.secondary}
          aria-busy={status === 'sending' || undefined}
          onClick={() => void resend(email)}
        >
          {status === 'sending' ? t('auth.submitting') : t('auth.verify.resend')}
        </button>
      )}
      <Link to={paths.signIn} className={styles.link}>
        {t('auth.verify.backToSignIn')}
      </Link>
    </section>
  );
}
