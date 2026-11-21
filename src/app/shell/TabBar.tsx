import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';
import { Icon } from '@/shared/ui/Icon';
import { LiquidIndicator } from '@/shared/ui/LiquidIndicator';
import { paths } from '../paths';
import { mainNav } from './navItems';
import styles from './TabBar.module.css';

const LOG_BUTTON_AFTER = 1; // after "Journey", per the mockups
const SLOTS = mainNav.length + 1; // the tabs and the log button, in equal columns

// Mobile only (under 640px): glass bottom bar with icon tabs and the "log practice" button.
export function TabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const current = mainNav.findIndex((item) => item.to === pathname);
  const slot = current > LOG_BUTTON_AFTER ? current + 1 : current;

  return (
    <>
      <div className={styles.fade} aria-hidden="true" />
      <nav className={styles.bar} aria-label={t('nav.main')}>
        <LiquidIndicator index={slot} count={SLOTS} />
        {mainNav.map((item, index) => (
          <Fragment key={item.to}>
            <NavLink to={item.to} end className={styles.tab} aria-label={t(item.labelKey)}>
              <Icon name={item.icon} />
            </NavLink>
            {index === LOG_BUTTON_AFTER && (
              <Link
                to={paths.logPractice}
                className={styles.logButton}
                aria-label={t('nav.logPractice')}
              >
                <Icon name="plus" className={styles.plusIcon} />
              </Link>
            )}
          </Fragment>
        ))}
      </nav>
    </>
  );
}
