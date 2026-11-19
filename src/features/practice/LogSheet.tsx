import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { HomePage } from '@/features/home/HomePage';
import { Icon } from '@/shared/ui/Icon';
import { ThemeToggle } from '@/shared/ui/ThemeToggle';
import styles from './LogPractice.module.css';

// The log opens over home, as in Miri's demo (19.11): a sheet that rises from the bottom on a
// phone, a dialog in the middle from 640px. Home stays behind it, so closing or saving lands on the
// ring that celebrates the session. It sits on the page itself: inside the app's frame, which
// moves while screens enter, a fixed layer would be held to the frame's box.
export function LogSheet({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void navigate(paths.home);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', close);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', close);
    };
  }, [navigate]);

  return (
    <>
      <HomePage />
      {createPortal(
        <>
          <div
            className={styles.scrim}
            aria-hidden="true"
            onClick={() => void navigate(paths.home)}
          />
          <section
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.logPractice')}
          >
            <div className={styles.sheetBar}>
              <span className={styles.grip} aria-hidden="true" />
              <ThemeToggle />
              <button
                type="button"
                className={styles.close}
                aria-label={t('log.close')}
                onClick={() => void navigate(paths.home)}
              >
                <Icon name="x" />
              </button>
            </div>
            {children}
          </section>
        </>,
        document.body,
      )}
    </>
  );
}
