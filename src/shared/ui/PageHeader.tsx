import { Bell } from '@/features/notifications/Bell';
import { Logo } from './Logo';
import styles from './PageHeader.module.css';
import { ThemeToggle } from './ThemeToggle';

type PageHeaderProps = {
  title: string;
  // Beside light and dark, such as a way out of a screen.
  actions?: React.ReactNode;
};

// Top of every app screen. Mobile shows the logo (the title stays for screen readers);
// from 640px the title is shown and the logo moves to the sidebar.
// The bell (#92) and the light and dark switch sit at the end.
export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <header className={styles.top}>
      <span className={styles.mobileLogo}>
        <Logo />
      </span>
      <h1 className={styles.title}>{title}</h1>
      <span className={styles.actions}>
        {actions}
        <Bell />
        <ThemeToggle />
      </span>
    </header>
  );
}
