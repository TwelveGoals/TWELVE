import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { paths } from '@/app/paths';
import { Logo } from '@/shared/ui/Logo';
import styles from './AuthHero.module.css';

type AuthHeroProps = {
  // The page's heading for screen readers. The visible title is the logo.
  title: string;
};

// Logo, tagline and the sign-up / sign-in switch. Each tab is its own URL (decision in #13).
export function AuthHero({ title }: AuthHeroProps) {
  const { t } = useTranslation();

  return (
    <>
      <h1 className={styles.srOnly}>{title}</h1>
      <div className={styles.hero}>
        <Logo size={64} wordmarkClassName={styles.wordmark} />
        <p className={styles.tagline}>{t('auth.tagline')}</p>
      </div>
      <nav className={styles.tabs} aria-label={t('auth.modes')}>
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
