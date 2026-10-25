import { Outlet } from 'react-router';
import styles from './AppShell.module.css';
import { SideNav } from './SideNav';
import { TabBar } from './TabBar';

// Frame for every signed-in screen: bottom bar under 640px, sidebar from 640px.
// Sign-up, story and tour screens render outside it.
export function AppShell() {
  return (
    <div className={styles.shell}>
      <SideNav />
      <main className={styles.main}>
        <div className={styles.content}>
          <Outlet />
        </div>
      </main>
      <TabBar />
    </div>
  );
}
