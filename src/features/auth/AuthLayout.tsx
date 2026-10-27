import { Outlet } from 'react-router';
import styles from './AuthLayout.module.css';

// Frame for the signed-out screens. The final design comes with the auth screens (#13, #17).
export function AuthLayout() {
  return (
    <main className={styles.main}>
      <div className={styles.content}>
        <Outlet />
      </div>
    </main>
  );
}
