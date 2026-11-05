import { Outlet } from 'react-router';
import { LanguageSwitch } from '@/shared/ui/LanguageSwitch';
import styles from './AuthLayout.module.css';

type AuthLayoutProps = {
  // Wider frame for screens that are not a form, such as the inspiration story.
  wide?: boolean;
};

// Frame for the signed-out screens: language switch on top, the screen below (mockup 1).
export function AuthLayout({ wide = false }: AuthLayoutProps) {
  return (
    <main className={styles.main}>
      <div className={wide ? `${styles.content} ${styles.wide}` : styles.content}>
        <div className={styles.top}>
          <LanguageSwitch />
        </div>
        <Outlet />
      </div>
    </main>
  );
}
