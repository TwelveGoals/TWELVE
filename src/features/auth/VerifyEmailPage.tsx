import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { supabase } from '@/shared/lib/supabase';
import { authErrorKey, emailRedirectUrl, type AuthErrorKey } from './authErrors';
import styles from './AuthForm.module.css';
import { CodeInput } from './CodeInput';
import { sessionQuery, useSession } from './session';

type ResendStatus = 'idle' | 'sending' | 'sent' | AuthErrorKey;
type CodeStatus = 'idle' | 'checking' | 'wrong' | 'done';

function emailFromState(state: unknown) {
  if (typeof state === 'object' && state !== null && 'email' in state) {
    return typeof state.email === 'string' ? state.email : undefined;
  }
  return undefined;
}

// Shown after sign-up, after signing in with an unverified email, and by the guard. The app stays
// closed until the email is confirmed. Since 29.11 (#103) the email carries a 6-digit code typed
// here, so it works whichever device reads the email; its link still works on the same device.
export function VerifyEmailPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const email = emailFromState(location.state) ?? session?.user.email;
  const [status, setStatus] = useState<ResendStatus>('idle');
  const [code, setCode] = useState('');
  const [codeStatus, setCodeStatus] = useState<CodeStatus>('idle');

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

  async function verify(address: string, token: string) {
    if (codeStatus === 'checking') return;
    setCodeStatus('checking');
    const { data, error } = await supabase.auth.verifyOtp({
      email: address,
      token,
      type: 'signup',
    });
    if (error || !data.session) {
      setCodeStatus('wrong');
      return;
    }
    setCodeStatus('done');
    queryClient.setQueryData(sessionQuery.queryKey, data.session);
    // Home sends a new user on to the story, the tour and the profile.
    void navigate(paths.home, { replace: true });
  }

  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{t('auth.verifyEmail')}</h1>
      <p>
        {email ? (
          <Trans
            i18nKey="auth.verify.codeSentTo"
            values={{ email }}
            components={{ email: <bdi className={styles.email} /> }}
          />
        ) : (
          t('auth.verify.sent')
        )}
      </p>
      {email && (
        <>
          <CodeInput
            value={code}
            label={t('auth.verify.codeLabel')}
            invalid={codeStatus === 'wrong'}
            onChange={(next) => {
              setCode(next);
              if (codeStatus === 'wrong') setCodeStatus('idle');
            }}
            onComplete={(full) => void verify(email, full)}
          />
          {codeStatus === 'checking' && (
            <p role="status" className={styles.muted}>
              {t('auth.submitting')}
            </p>
          )}
          {codeStatus === 'done' && (
            <p role="status" className={styles.success}>
              {t('auth.verify.verified')}
            </p>
          )}
          {codeStatus === 'wrong' && (
            <p role="alert" className={styles.alert}>
              {t('auth.verify.wrongCode')}
            </p>
          )}
          <p className={styles.muted}>{t('auth.verify.notArrived')}</p>
        </>
      )}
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
      {/* For everyone, so it reveals nothing: a repeated sign-up gets no email (#112). */}
      <p className={styles.muted}>
        {t('auth.verify.alreadySignedUp')}{' '}
        <Link to={paths.signIn} className={styles.link}>
          {t('auth.verify.signInInstead')}
        </Link>
      </p>
    </section>
  );
}
