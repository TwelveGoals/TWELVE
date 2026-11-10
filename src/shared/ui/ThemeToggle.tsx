import { useTranslation } from 'react-i18next';
import { applyTheme, useEffectiveTheme } from '@/shared/lib/theme';
import { Icon } from './Icon';
import styles from './ThemeToggle.module.css';

// The light and dark switch at the top of every screen. It shows the mode it switches to.
// Both icons are always there: on a switch one spins out as the other spins in (decision of 10.11).
export function ThemeToggle() {
  const { t } = useTranslation();
  const theme = useEffectiveTheme();
  const next = theme === 'dark' ? 'light' : 'dark';

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-label={next === 'dark' ? t('theme.toDark') : t('theme.toLight')}
      onClick={() => applyTheme(next)}
    >
      <Icon name="moon" className={next === 'dark' ? styles.shown : styles.hidden} />
      <Icon name="sun" className={next === 'light' ? styles.shown : styles.hidden} />
    </button>
  );
}
