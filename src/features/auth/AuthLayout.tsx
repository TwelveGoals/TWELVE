import { Outlet } from 'react-router';
import { LanguageSwitch } from '@/shared/ui/LanguageSwitch';
import styles from './AuthLayout.module.css';

// Frame for the signed-out screens: language switch on top, the screen below (mockup 1).
export function AuthLayout() {
  return (
    <main className={styles.main}>
      <div className={styles.content}>
        <div className={styles.top}>
          <LanguageSwitch />
        </div>
        <Outlet />
      </div>
    </main>
  );
}
