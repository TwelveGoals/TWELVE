import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/shared/ui/Icon';
import { InstallSteps } from './PhoneNotifications';
import { turnOnPush } from './push';
import { usePushState } from './usePushState';
import styles from './PushPrompt.module.css';

// Right after "goal confirmed" (#73, decision of 16.11): the one moment the app offers phone
// reminders, never on page load. Shown only where it can still be turned on; settings hold the rest.
export function PushPrompt() {
  const { t } = useTranslation();
  const [state, setState] = usePushState();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [turnedOn, setTurnedOn] = useState(false);

  if (dismissed || !state) return null;
  if (turnedOn) {
    return (
      <p className={styles.done} role="status">
        <Icon name="check" />
        {t('push.prompt.done')}
      </p>
    );
  }
  // Already on, or it cannot be turned on here.
  if (state === 'on' || state === 'unavailable' || state === 'blocked') return null;

  const allow = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const next = await turnOnPush();
      setTurnedOn(next === 'on');
      setState(next);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.prompt} aria-labelledby="push-prompt-title">
      <h2 id="push-prompt-title" className={styles.title}>
        <Icon name="bell" />
        {t('push.prompt.title')}
      </h2>
      <p className={styles.text}>{t('push.prompt.text')}</p>
      {state === 'install' ? (
        <>
          <p className={styles.text}>{t('push.prompt.install')}</p>
          <InstallSteps />
        </>
      ) : (
        <button
          type="button"
          className={styles.allow}
          aria-busy={busy || undefined}
          onClick={() => void allow()}
        >
          {t('push.prompt.allow')}
        </button>
      )}
      {failed && (
        <p role="alert" className={styles.failed}>
          {t('auth.errors.generic')}
        </p>
      )}
      <button type="button" className={styles.later} onClick={() => setDismissed(true)}>
        {t('push.prompt.later')}
      </button>
    </section>
  );
}
