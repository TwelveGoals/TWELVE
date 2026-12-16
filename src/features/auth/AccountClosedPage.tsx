import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppNow } from '@/shared/lib/clock';
import { supabase } from '@/shared/lib/supabase';
import { restoreAccount, useClosedAccount } from './account';
import styles from './AuthForm.module.css';
import { useSession } from './session';

// A closed account (#122, decision of 17.12): the only screen it sees. Restoring takes one tap,
// within 14 days of closing; signing in alone does not restore. After 14 days the hourly job
// deletes it; until it runs, only signing out is left.
export function AccountClosedPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { data: closed } = useClosedAccount(session);
  const appNow = useAppNow();
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'expired'>('idle');
  if (!closed || !session) return null;

  const date = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long' }).format(
    new Date(closed.deleteOn),
  );
  const expired = state === 'expired' || new Date(closed.deleteOn).getTime() <= appNow().getTime();

  const restore = async () => {
    setState('busy');
    try {
      // The guard sees the open account and sends the user home.
      const restored = await restoreAccount(queryClient, session.user.id);
      if (!restored) setState('expired');
    } catch {
      setState('failed');
    }
  };

  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{t('account.closed.title')}</h1>
      <p className={styles.muted}>
        {expired ? t('account.closed.expired') : t('account.closed.text', { date })}
      </p>
      {state === 'failed' && (
        <p role="alert" className={styles.alert}>
          {t('account.closed.failed')}
        </p>
      )}
      {!expired && (
        <button
          type="button"
          className={styles.primary}
          aria-busy={state === 'busy' || undefined}
          onClick={() => state !== 'busy' && void restore()}
        >
          {state === 'busy' ? t('auth.submitting') : t('account.closed.restore')}
        </button>
      )}
      <button
        type="button"
        className={styles.secondary}
        onClick={() => void supabase.auth.signOut({ scope: 'local' })}
      >
        {t('auth.signOut')}
      </button>
    </section>
  );
}
