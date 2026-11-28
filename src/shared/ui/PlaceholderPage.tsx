import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from './PageHeader';
import styles from './PlaceholderPage.module.css';

type PlaceholderPageProps = {
  title: string;
  children?: ReactNode;
};

// Stand-in for screens not built yet, so navigation can be tested end to end.
export function PlaceholderPage({ title, children }: PlaceholderPageProps) {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader title={title} />
      <div className={styles.card}>
        <p className={styles.text}>{t('placeholder.comingSoon')}</p>
        {children}
      </div>
    </>
  );
}
