import { useTranslation } from 'react-i18next';
import styles from './Logo.module.css';

const MONTHS = 12;
// The fixed brand mark shows 4 filled dots (design system, section 9).
const BRAND_FILLED = 4;

function dotPosition(index: number) {
  const angle = (index / MONTHS) * Math.PI * 2;
  return { cx: 12 + 9 * Math.sin(angle), cy: 12 - 9 * Math.cos(angle) };
}

type LogoProps = {
  size?: number;
  // Lets a layout hide the wordmark visually (e.g. the icon-only tablet sidebar).
  wordmarkClassName?: string;
};

export function Logo({ size = 26, wordmarkClassName }: LogoProps) {
  const { t } = useTranslation();

  return (
    <span className={styles.logo}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {Array.from({ length: MONTHS }, (_, index) => {
          const { cx, cy } = dotPosition(index);
          return (
            <circle
              key={index}
              cx={cx.toFixed(2)}
              cy={cy.toFixed(2)}
              r="1.7"
              className={index < BRAND_FILLED ? styles.filled : styles.empty}
            />
          );
        })}
      </svg>
      <span className={wordmarkClassName}>{t('app.name')}</span>
    </span>
  );
}
