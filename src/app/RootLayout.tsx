import { Outlet } from 'react-router';
import { LanguageSwitch } from '@/shared/ui/LanguageSwitch';
import styles from './RootLayout.module.css';

export function RootLayout() {
  return (
    <main className={styles.main}>
      {/* Temporary, until the app shell and Settings exist: lets us check both languages and RTL. */}
      <div className={styles.toolbar}>
        <LanguageSwitch />
      </div>
      <Outlet />
    </main>
  );
}
