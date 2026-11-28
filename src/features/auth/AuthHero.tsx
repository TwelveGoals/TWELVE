import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { paths } from '@/app/paths';
import { LiquidIndicator } from '@/shared/ui/LiquidIndicator';
import { Logo } from '@/shared/ui/Logo';
import styles from './AuthHero.module.css';

type AuthHeroProps = {
  // The page's heading for screen readers. The visible title is the logo.
  title: string;
};

// Each tab is its own page, so the switch mounts again on every switch. The last tab is kept
// here so the selection flows from it instead of jumping.
let lastTab = -1;

// Logo, tagline and the sign-up / sign-in switch. Each tab is its own URL (decision in #13).
export function AuthHero({ title }: AuthHeroProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const tab = pathname === paths.signUp ? 0 : 1;
  const from = lastTab < 0 ? tab : lastTab;

  useEffect(() => {
    lastTab = tab;
  }, [tab]);

  return (
    <>
      <h1 className={styles.srOnly}>{title}</h1>
      <div className={styles.hero}>
        <Logo size={64} wordmarkClassName={styles.wordmark} />
        <p className={styles.tagline}>{t('auth.tagline')}</p>
      </div>
      <nav className={styles.tabs} aria-label={t('auth.modes')}>
        <LiquidIndicator index={tab} count={2} from={from} />
        <NavLink to={paths.signUp} className={styles.tab}>
          {t('auth.signUp')}
        </NavLink>
        <NavLink to={paths.signIn} className={styles.tab}>
          {t('auth.signIn')}
        </NavLink>
      </nav>
    </>
  );
}
