import type { CSSProperties, ReactNode } from 'react';
import { stationState } from '@/domain/journey';
import styles from './StationsRing.module.css';

const STATIONS = 12;

type RingStation = {
  monthIndex: number;
  startsOn: string;
  skillId: string | null;
  confirmedAt: string | null;
  result: 'reached' | 'not_reached' | null;
};

// The journey's 12 stations as a small ring: reached months in sea blue, a gap in amber, the rest
// quiet, and one month lit. Decorative: the page around it says everything in words.
// Used by the month summary (#120, with its arc and halo from #136) and the top of settings (#121).
export function StationsRing({
  stations,
  lit,
  monthStart,
  progress,
  tone = 'reached',
  children,
}: {
  stations: RingStation[];
  // The month to light, if any.
  lit?: number;
  // The first day of the user's current month, for each station's state.
  monthStart: string;
  // An arc over the ring, 0 to 1, from the top: how far the month got (month summary, #136).
  progress?: number;
  // The arc's colour: sea blue when the goal was reached, amber when not (never red).
  tone?: 'reached' | 'missed';
  // What sits in the middle: an icon, an initial.
  children?: ReactNode;
}) {
  const point = (i: number) => {
    const angle = (i / STATIONS) * Math.PI * 2;
    return { x: 60 + 46 * Math.sin(angle), y: 60 - 46 * Math.cos(angle) };
  };
  return (
    <div className={styles.stage} data-arc={progress != null ? tone : undefined} aria-hidden="true">
      <svg className={styles.ring} viewBox="0 0 120 120" focusable="false">
        <circle className={styles.track} cx="60" cy="60" r="46" />
        {progress != null && progress > 0 && (
          <circle
            className={styles.arc}
            cx="60"
            cy="60"
            r="46"
            pathLength={1}
            style={{ '--progress': Math.min(1, progress) } as CSSProperties}
          />
        )}
        {stations.map((s, i) => {
          const { x, y } = point(i);
          const isLit = s.monthIndex === lit;
          return (
            <circle
              key={s.monthIndex}
              className={styles.dot}
              data-state={stationState(s, monthStart)}
              data-lit={isLit || undefined}
              cx={x}
              cy={y}
              r={isLit ? 8 : 5}
              style={{ '--i': i } as CSSProperties}
            />
          );
        })}
      </svg>
      {children != null && <span className={styles.center}>{children}</span>}
    </div>
  );
}
