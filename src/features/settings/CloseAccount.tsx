import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { closeAccount, DELETION_DAYS } from '@/features/auth/account';
import { useSession } from '@/features/auth/session';
import { useAppNow } from '@/shared/lib/clock';
import styles from './CloseAccount.module.css';

// Closing the account (#122, decision of 17.12): a confirmation that says what happens and until
// when it can be restored, then one button. Restoring is open for 14 days, so no password or
// username is asked. After closing, the guard moves the user to the restore screen.
export function CloseAccount() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const appNow = useAppNow();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <button type="button" className={styles.open} onClick={() => setOpen(true)}>
        {t('account.close.open')}
      </button>
    );
  }

  const date = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long' }).format(
    new Date(appNow().getTime() + DELETION_DAYS * 86_400_000),
  );

  const confirm = async () => {
    if (!session || state === 'busy') return;
    setState('busy');
    try {
      await closeAccount(queryClient, session.user.id);
    } catch {
      setState('failed');
    }
  };

  return (
    <div
      ref={panel}
      className={styles.panel}
      role="group"
      aria-labelledby="close-account-title"
      tabIndex={-1}
    >
      <h3 id="close-account-title" className={styles.title}>
        {t('account.close.title')}
      </h3>
      <p>{t('account.close.text', { date })}</p>
      <p className={styles.muted}>{t('account.close.restore', { date })}</p>
      {state === 'failed' && (
        <p role="alert" className={styles.alert}>
          {t('account.close.failed')}
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.confirm}
          aria-busy={state === 'busy' || undefined}
          onClick={() => void confirm()}
        >
          {state === 'busy' ? t('auth.submitting') : t('account.close.confirm')}
        </button>
        <button
          type="button"
          className={styles.cancel}
          onClick={() => {
            setOpen(false);
            setState('idle');
          }}
        >
          {t('account.close.cancel')}
        </button>
      </div>
    </div>
  );
}
