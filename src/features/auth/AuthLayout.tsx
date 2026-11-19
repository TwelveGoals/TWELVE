import { Outlet } from 'react-router';
import { LanguageSwitch } from '@/shared/ui/LanguageSwitch';
import { ThemeToggle } from '@/shared/ui/ThemeToggle';
import styles from './AuthLayout.module.css';

type AuthLayoutProps = {
  // Wider frame for screens that are not a form, such as the inspiration story.
  wide?: boolean;
};

// Frame for the signed-out, onboarding and journey setup screens: language and light or dark on
// top, the screen below (mockup 1).
export function AuthLayout({ wide = false }: AuthLayoutProps) {
  return (
    <main className={styles.main}>
      <div className={wide ? `${styles.content} ${styles.wide}` : styles.content}>
        <div className={styles.top}>
          <ThemeToggle />
          <LanguageSwitch />
        </div>
        {/* Each screen enters: global.css, .screen (idea 1 of 18.11). */}
        <div className="screen">
          <Outlet />
        </div>
      </div>
    </main>
  );
}
