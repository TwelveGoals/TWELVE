import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router';
import { InstallOffer } from '@/features/install/InstallSheet';
import { rememberScreen } from '@/shared/lib/lastScreen';
import styles from './AppShell.module.css';
import { SideNav } from './SideNav';
import { TabBar } from './TabBar';

// Frame for every signed-in screen: bottom bar under 640px, sidebar from 640px.
// Sign-up, story and tour screens render outside it.
export function AppShell() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  useEffect(() => rememberScreen(pathname), [pathname]);

  return (
    <div className={styles.shell}>
      {/* First stop of the keyboard: past the navigation, straight to the screen (WCAG 2.4.1). */}
      <a className={styles.skip} href="#content">
        {t('nav.skip')}
      </a>
      <SideNav />
      <main id="content" className={styles.main} tabIndex={-1}>
        <div className={styles.content}>
          {/* Each screen enters: global.css, .screen (idea 1 of 18.11). */}
          <div className="screen">
            <Outlet />
          </div>
        </div>
      </main>
      <TabBar />
      {/* Once, on a phone in the browser: put Twelve on the home screen (31.12). */}
      <InstallOffer />
    </div>
  );
}
