import { Logo } from './Logo';
import styles from './PageHeader.module.css';

type PageHeaderProps = {
  title: string;
};

// Top of every app screen. Mobile shows the logo (the title stays for screen readers);
// from 640px the title is shown and the logo moves to the sidebar.
// The notifications bell joins here with the bell feature (sprint 5).
export function PageHeader({ title }: PageHeaderProps) {
  return (
    <header className={styles.top}>
      <span className={styles.mobileLogo}>
        <Logo />
      </span>
      <h1 className={styles.title}>{title}</h1>
    </header>
  );
}
