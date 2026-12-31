import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { markInstallSeen, promptInstall, shouldOfferInstall, useInstall } from './install';
import styles from './InstallSheet.module.css';

const BENEFITS: { icon: IconName; key: 'notifications' | 'icon' | 'full'; tone: string }[] = [
  { icon: 'bell', key: 'notifications', tone: 'brand' },
  { icon: 'home', key: 'icon', tone: 'accent' },
  { icon: 'phone', key: 'full', tone: 'warm' },
];

const STEPS: Record<'ios' | 'android', IconName[]> = {
  ios: ['share', 'addSquare', 'check'],
  android: ['menu', 'addSquare', 'check'],
};
// The other apps on the drawn phone's home screen: soft tints only.
const APPS = [
  'warm',
  'accent',
  'brand',
  'warm',
  'accent',
  'brand',
  'brand',
  'accent',
  'brand',
  'warm',
  'accent',
  'brand',
  'accent',
  'brand',
  'warm',
  'accent',
] as const;
const TWELVE_AT = 6;
const DOCK = ['accent', 'brand', 'warm', 'brand'] as const;
const STEP_KEYS = ['1', '2', '3'] as const;

// The install screen (31.12, option 3 of the demo, lighter): a light glass sheet with a phone and
// the three things she gains, then Android's own dialog, or the three steps on an iPhone (and on an
// Android browser without the dialog). Closing it in any way counts as seen.
export function InstallSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const { platform, canPrompt } = useInstall();
  const [view, setView] = useState<'intro' | 'steps'>('intro');

  const close = () => {
    markInstallSeen();
    onClose();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        markInstallSeen();
        onClose();
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const install = async () => {
    if (!canPrompt) {
      setView('steps');
      return;
    }
    const accepted = await promptInstall();
    if (accepted) close();
    else setView('steps');
  };

  return createPortal(
    <>
      <div className={styles.scrim} aria-hidden="true" onClick={close} />
      <section
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
      >
        <div className={styles.bar}>
          <span className={styles.grip} aria-hidden="true" />
          <button
            type="button"
            className={styles.close}
            aria-label={t('install.close')}
            onClick={close}
          >
            <Icon name="x" />
          </button>
        </div>

        {view === 'intro' ? (
          <>
            <div className={styles.intro}>
              <div className={styles.introText}>
                <p className={styles.eyebrow}>{t('install.eyebrow')}</p>
                <h2 id={`${id}-title`} className={styles.title}>
                  {t('install.title')}
                </h2>
                <p className={styles.lead}>{t('install.lead')}</p>
              </div>
              {/* The demo's phone (Miri and Odelya, 31.12): a home screen of soft app icons, and
                  Twelve's icon pulsing among them. */}
              <div className={styles.phone} aria-hidden="true">
                <div className={styles.screen}>
                  <div className={styles.apps}>
                    {APPS.map((tone, index) =>
                      index === TWELVE_AT ? (
                        <span key={index} className={styles.twelve}>
                          12
                        </span>
                      ) : (
                        <span key={index} className={styles.app} data-tone={tone} />
                      ),
                    )}
                  </div>
                  <div className={styles.dock}>
                    {DOCK.map((tone, index) => (
                      <span key={index} className={styles.app} data-tone={tone} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <ul className={styles.benefits}>
              {BENEFITS.map(({ icon, key, tone }) => (
                <li key={key} className={styles.benefit} data-tone={tone}>
                  <span className={styles.benefitIcon} aria-hidden="true">
                    <Icon name={icon} />
                  </span>
                  <span>
                    <b>{t(`install.benefits.${key}.title`)}</b>
                    <small>{t(`install.benefits.${key}.text`)}</small>
                  </span>
                </li>
              ))}
            </ul>
            <p className={styles.calm}>
              <Icon name="check" />
              {t('install.calm')}
            </p>
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={() => void install()}>
                <Icon name="phone" />
                {canPrompt ? t('install.now') : t('install.how')}
              </button>
              <button type="button" className={styles.later} onClick={close}>
                {t('install.later')}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className={styles.eyebrow}>{t(`install.steps.${platform}.eyebrow`)}</p>
            <h2 id={`${id}-title`} className={styles.title}>
              {t('install.steps.title')}
            </h2>
            <ol className={styles.steps}>
              {STEPS[platform].map((icon, index) => (
                <li key={icon} className={styles.step}>
                  <span className={styles.stepNumber}>{index + 1}</span>
                  <span className={styles.stepText}>
                    {t(`install.steps.${platform}.${STEP_KEYS[index]!}`)}
                  </span>
                  <span className={styles.stepIcon} aria-hidden="true">
                    <Icon name={icon} />
                  </span>
                </li>
              ))}
            </ol>
            <p className={styles.calm}>{t('install.steps.after')}</p>
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={close}>
                {t('install.steps.done')}
              </button>
              <button type="button" className={styles.later} onClick={() => setView('intro')}>
                {t('install.steps.back')}
              </button>
            </div>
          </>
        )}
      </section>
    </>,
    document.body,
  );
}

// Opens the screen by itself, once, on a phone or tablet in the browser (AppShell).
export function InstallOffer() {
  const [open, setOpen] = useState(shouldOfferInstall);
  if (!open) return null;
  return <InstallSheet onClose={() => setOpen(false)} />;
}
