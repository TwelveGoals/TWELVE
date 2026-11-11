import { useTranslation } from 'react-i18next';
import { applyTheme, useThemeChoice, type ThemeChoice as Choice } from '@/shared/lib/theme';
import styles from './ThemeChoice.module.css';

const CHOICES: Choice[] = ['light', 'dark', 'system'];

// Settings: light, dark, or follow the device. The button at the top of each screen switches
// between light and dark; this is where "follow the device" comes back (decision of 10.11).
export function ThemeChoice() {
  const { t } = useTranslation();
  const current = useThemeChoice();

  return (
    <div className={styles.group} role="group" aria-label={t('theme.label')}>
      {CHOICES.map((choice) => (
        <button
          key={choice}
          type="button"
          className={styles.option}
          aria-pressed={current === choice}
          onClick={() => applyTheme(choice)}
        >
          {t(`theme.${choice}`)}
        </button>
      ))}
    </div>
  );
}
