import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';
import { Icon } from '@/shared/ui/Icon';
import { LiquidIndicator } from '@/shared/ui/LiquidIndicator';
import { Logo } from '@/shared/ui/Logo';
import { paths } from '../paths';
import { mainNav } from './navItems';
import styles from './SideNav.module.css';

// Tablet (640-1023): icons only, labels stay available to screen readers. Desktop: icons and labels.
export function SideNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <aside className={styles.side}>
      <Link to={paths.home} className={styles.logoLink}>
        <Logo wordmarkClassName={styles.label} />
      </Link>
      <nav className={styles.nav} aria-label={t('nav.main')}>
        <LiquidIndicator
          axis="y"
          index={mainNav.findIndex((item) => item.to === pathname)}
          count={mainNav.length}
        />
        {mainNav.map((item) => (
          <NavLink key={item.to} to={item.to} end className={styles.item}>
            <Icon name={item.icon} />
            <span className={styles.label}>{t(item.labelKey)}</span>
          </NavLink>
        ))}
      </nav>
      <Link to={paths.logPractice} className={styles.logButton}>
        <Icon name="plus" />
        <span className={styles.label}>{t('nav.logPractice')}</span>
      </Link>
      <div className={styles.footer}>
        <NavLink to={paths.settings} className={styles.item}>
          <Icon name="sliders" />
          <span className={styles.label}>{t('nav.settings')}</span>
        </NavLink>
      </div>
    </aside>
  );
}
