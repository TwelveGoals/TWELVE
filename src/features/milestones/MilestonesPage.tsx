import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/shared/ui/PageHeader';
import styles from './MilestonesPage.module.css';

// The milestone feed comes after launch (decision of 13.12, #126). Until then the tab stays, with a
// friendly "coming soon": a small crane in the app's line style lifts a block, swaying gently.
export function MilestonesPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('nav.milestones')} />
      <section className={styles.card}>
        <Crane />
        <h2 className={styles.title}>{t('milestones.soon.title')}</h2>
        <p className={styles.text}>{t('milestones.soon.text')}</p>
      </section>
    </>
  );
}

function Crane() {
  return (
    <svg className={styles.crane} viewBox="0 0 170 140" aria-hidden="true">
      <defs>
        <linearGradient id="crane-block" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f2fd6" />
          <stop offset="1" stopColor="#a98bfa" />
        </linearGradient>
      </defs>
      <path className={styles.ground} d="M18 130H152" />
      <g className={styles.frame}>
        {/* The mast, with its lattice. */}
        <path d="M46 130V36M58 130V36" />
        <path d="M46 124 58 112 46 100 58 88 46 76 58 64 46 52 58 40" />
        {/* The jib, its peak, ties and counterweight. */}
        <path d="M26 36H150M46 36 52 22 58 36M52 22 140 36M52 22 26 36" />
        <rect x="27" y="36" width="14" height="9" rx="2" />
        <path d="M60 130H74M32 130H46" />
      </g>
      <g className={styles.load}>
        <path className={styles.cable} d="M124 36V76" />
        <path className={styles.hook} d="M120 76h8M124 76v4" />
        <rect x="112" y="80" width="24" height="18" rx="5" fill="url(#crane-block)" />
        <circle cx="124" cy="89" r="3.5" className={styles.dot} />
      </g>
    </svg>
  );
}
