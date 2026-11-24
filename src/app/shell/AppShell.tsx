import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { rememberScreen } from '@/shared/lib/lastScreen';
import styles from './AppShell.module.css';
import { SideNav } from './SideNav';
import { TabBar } from './TabBar';

// Frame for every signed-in screen: bottom bar under 640px, sidebar from 640px.
// Sign-up, story and tour screens render outside it.
export function AppShell() {
  const { pathname } = useLocation();
  useEffect(() => rememberScreen(pathname), [pathname]);

  return (
    <div className={styles.shell}>
      <SideNav />
      <main className={styles.main}>
        <div className={styles.content}>
          {/* Each screen enters: global.css, .screen (idea 1 of 18.11). */}
          <div className="screen">
            <Outlet />
          </div>
        </div>
      </main>
      <TabBar />
    </div>
  );
}
