import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/shared/ui/Icon';
import styles from './InviteCard.module.css';

type Outcome = 'copied' | 'manual' | null;

// "Invite friends" on the profile page (#91, decisions of 21.11 and 23.11): the phone's share sheet
// with a short line and the app's address. Without a share sheet (most computers) the link is
// copied; if even that is refused, the link is shown to copy by hand. Nothing is stored or tracked.
export function InviteCard() {
  const { t } = useTranslation();
  const id = useId();
  const [outcome, setOutcome] = useState<Outcome>(null);
  // The address of this environment: staging shares staging, production shares production.
  const url = window.location.origin;

  const invite = async () => {
    setOutcome(null);
    const text = t('invite.shareText');
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: t('app.name'), text, url });
        return;
      } catch (error) {
        // She closed the share sheet: nothing to say.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setOutcome('copied');
    } catch {
      setOutcome('manual');
    }
  };

  return (
    <section className={styles.card} aria-labelledby={`${id}-title`}>
      <span className={styles.icon} aria-hidden="true">
        <Icon name="users" />
      </span>
      <div className={styles.text}>
        <h2 id={`${id}-title`} className={styles.title}>
          {t('invite.title')}
        </h2>
        <p className={styles.body}>{t('invite.body')}</p>
      </div>
      <button type="button" className={styles.button} onClick={() => void invite()}>
        <Icon name="share" />
        {t('invite.button')}
      </button>
      <p className={styles.status} role="status">
        {outcome === 'copied' && t('invite.copied')}
        {outcome === 'manual' && (
          <>
            {t('invite.manual')}{' '}
            <bdi dir="ltr" className={styles.link}>
              {url}
            </bdi>
          </>
        )}
      </p>
    </section>
  );
}
