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
// The light and dark switch sits at the end; the notifications bell joins it in sprint 5.
export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <header className={styles.top}>
      <span className={styles.mobileLogo}>
        <Logo />
      </span>
      <h1 className={styles.title}>{title}</h1>
      <span className={styles.actions}>
        {actions}
        <ThemeToggle />
      </span>
    </header>
  );
}
