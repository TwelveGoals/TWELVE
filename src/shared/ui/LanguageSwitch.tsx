import { useTranslation } from 'react-i18next';
import { LANGUAGES, setLanguage } from '@/shared/lib/i18n';
import { LiquidIndicator } from './LiquidIndicator';
import styles from './LanguageSwitch.module.css';

export function LanguageSwitch() {
  const { t, i18n } = useTranslation();

  return (
    <div className={styles.group} role="group" aria-label={t('language.label')}>
      <LiquidIndicator
        index={LANGUAGES.indexOf(i18n.language as (typeof LANGUAGES)[number])}
        count={LANGUAGES.length}
      />
      {LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          className={styles.option}
          aria-pressed={i18n.language === lang}
          onClick={() => void setLanguage(lang)}
        >
          {t(`language.${lang}`)}
        </button>
      ))}
    </div>
  );
}
