import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { appNow, useTestClock } from '@/shared/lib/clock';
import styles from './TestClockBanner.module.css';

// Shown on staging while the test clock is moved, so nobody mistakes it for the real date (#32).
export function TestClockBanner() {
  const { t, i18n } = useTranslation();
  const { data: status } = useTestClock();
  const [, setTick] = useState(0);
  const moved = Boolean(status?.enabled && status.offsetSeconds !== 0);

  useEffect(() => {
    if (!moved) return;
    const id = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, [moved]);

  if (!moved) return null;

  const time = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(appNow(status));

  return (
    <div className={styles.banner} role="status">
      {t('testClock.banner')} <bdi className={styles.time}>{time}</bdi>
    </div>
  );
}
