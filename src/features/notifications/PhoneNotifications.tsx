import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/shared/ui/Icon';
import { PUSH_KINDS, savePushKinds, turnOffPush, turnOnPush, type PushKind } from './push';
import { usePushState } from './usePushState';
import styles from './PhoneNotifications.module.css';

type Props = {
  userId: string;
  // The kinds saved in the profile.
  kinds: PushKind[];
  isAdmin: boolean;
  onKinds: (kinds: PushKind[]) => void;
  onSaved: () => void;
  onFailed: () => void;
};

// Settings > notifications (#73): a switch for this device, then which kinds come to it. The switch
// is never disabled: where it cannot work (a browser without it, an iPhone outside the home screen,
// a refusal in the browser), it stays active and the reason shows under it.
export function PhoneNotifications({ userId, kinds, isAdmin, onKinds, onSaved, onFailed }: Props) {
  const { t } = useTranslation();
  const [state, setState] = usePushState();
  const [busy, setBusy] = useState(false);
  const on = state === 'on';

  const toggle = async () => {
    if (busy || !state) return;
    setBusy(true);
    try {
      const next = on ? await turnOffPush() : await turnOnPush();
      setState(next);
      if (next === 'on' || (on && next === 'off')) onSaved();
    } catch {
      onFailed();
    } finally {
      setBusy(false);
    }
  };

  const pick = (kind: PushKind, chosen: boolean) => {
    const next = PUSH_KINDS.filter((k) => (k === kind ? chosen : kinds.includes(k)));
    onKinds(next);
    savePushKinds(userId, next).then(onSaved, onFailed);
  };

  const reason =
    state === 'unavailable' || state === 'blocked' || state === 'install'
      ? t(`settings.notifications.phone.${state}`)
      : null;

  return (
    <div className={styles.phone}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-busy={busy || undefined}
        aria-describedby={reason ? 'push-reason' : undefined}
        className={styles.toggle}
        onClick={() => void toggle()}
      >
        <span className={styles.switch} aria-hidden="true">
          <span className={styles.knob} />
        </span>
        <span className={styles.text}>
          <span className={styles.title}>{t('settings.notifications.phone.title')}</span>
          <span className={styles.detail}>
            {t(on ? 'settings.notifications.phone.on' : 'settings.notifications.phone.off')}
          </span>
        </span>
      </button>

      {reason && (
        <p id="push-reason" className={styles.reason}>
          <Icon name="bell" />
          {reason}
        </p>
      )}
      {state === 'install' && <InstallSteps />}

      {on && (
        <fieldset className={styles.kinds}>
          <legend className={styles.legend}>{t('settings.notifications.phone.kindsTitle')}</legend>
          {PUSH_KINDS.filter((kind) => kind !== 'admin' || isAdmin).map((kind) => (
            <label key={kind} className={styles.kind}>
              <input
                type="checkbox"
                checked={kinds.includes(kind)}
                onChange={(event) => pick(kind, event.target.checked)}
              />
              <span>
                <span className={styles.kindTitle}>
                  {t(`settings.notifications.phone.kinds.${kind}`)}
                </span>
                <span className={styles.kindHint}>
                  {t(`settings.notifications.phone.kinds.${kind}Hint`)}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

// iPhone and iPad (iOS 16.4 and up): notifications work only for an app added to the home screen.
export function InstallSteps() {
  const { t } = useTranslation();
  return (
    <ol className={styles.steps}>
      <li>
        <Icon name="share" />
        {t('settings.notifications.phone.steps.share')}
      </li>
      <li>
        <Icon name="plus" />
        {t('settings.notifications.phone.steps.add')}
      </li>
      <li>
        <Icon name="bell" />
        {t('settings.notifications.phone.steps.open')}
      </li>
    </ol>
  );
}
