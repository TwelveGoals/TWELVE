import { Outlet } from 'react-router';
import styles from './RootLayout.module.css';

export function RootLayout() {
  return (
    <main className={styles.main}>
      <Outlet />
    </main>
  );
}
