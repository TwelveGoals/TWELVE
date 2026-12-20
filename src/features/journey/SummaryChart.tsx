import { useEffect, useRef, useState } from 'react';
import type { SummaryPath } from '@/domain/monthSummary';
import { daysInMonth } from '@/domain/practice';
import { Icon } from '@/shared/ui/Icon';
import styles from './SummaryChart.module.css';

// The month summary's "road to the goal" (#136, decisions of 18.12, Odelya): our own SVG, no chart
// library (decision 1A). A goal with a number or a streak is a line over the month's days with the
// goal as a dashed line, and a circle that pops on the day the goal was reached. A done-or-not goal
// has the month's days instead (2A). Time runs from the start side, so right to left in Hebrew.
// The line draws itself and the circle pops; for those who asked for less motion, it is all there.

const PAD = { top: 18, bottom: 14, side: 14 };

// The plot's size in pixels, so lines and circles stay crisp at every width.
function useBoxSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 320, height: 200 });
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export function SummaryChart({
  path,
  startsOn,
  rtl,
  label,
  goalLabel,
  edges,
}: {
  path: SummaryPath;
  startsOn: string;
  rtl: boolean;
  // The whole chart in words, for screen readers.
  label: string;
  // "Goal 30", written at the goal line's end.
  goalLabel: string;
  // The month's first and last day, under the line.
  edges: [string, string];
}) {
  if (path.kind === 'days') return <MonthDays path={path} startsOn={startsOn} label={label} />;
  return (
    <Line
      path={path}
      startsOn={startsOn}
      rtl={rtl}
      label={label}
      goalLabel={goalLabel}
      edges={edges}
    />
  );
}

function Line({
  path,
  startsOn,
  rtl,
  label,
  goalLabel,
  edges,
}: {
  path: Extract<SummaryPath, { kind: 'line' }>;
  startsOn: string;
  rtl: boolean;
  label: string;
  goalLabel: string;
  edges: [string, string];
}) {
  const [ref, { width, height }] = useBoxSize();
  const days = daysInMonth(startsOn);
  const values = [...path.points.map((p) => p.value), path.target];
  // Around the month's own results and the goal, with a little room above and below.
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const lo = min - span * 0.12;
  const hi = max + span * 0.12;

  const x = (day: string) => {
    const at = (Number(day.slice(8, 10)) - 1) / Math.max(1, days - 1);
    const fromStart = PAD.side + at * (width - PAD.side * 2);
    return rtl ? width - fromStart : fromStart;
  };
  const y = (value: number) =>
    PAD.top + (1 - (value - lo) / (hi - lo)) * (height - PAD.top - PAD.bottom);

  const line = path.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.day).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(' ');
  const goalY = y(path.target);
  const reached = path.points.find((p) => p.day === path.reachedDay);

  return (
    <figure className={styles.figure}>
      <div ref={ref} className={styles.plot}>
        <svg
          className={styles.svg}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={label}
          focusable="false"
        >
          <line className={styles.goal} x1={PAD.side} x2={width - PAD.side} y1={goalY} y2={goalY} />
          {/* At the month's first day, inside the plot. In RTL, "start" is the text's right end,
              so one anchor keeps the label inside in both directions. */}
          <text
            className={styles.goalText}
            x={rtl ? width - PAD.side : PAD.side}
            y={goalY - 6}
            textAnchor="start"
          >
            {goalLabel}
          </text>
          {path.points.length > 1 && <path className={styles.line} d={line} pathLength={1} />}
          {path.points.map((p) => (
            <circle key={p.day} className={styles.point} cx={x(p.day)} cy={y(p.value)} r={3.5} />
          ))}
          {reached && (
            <g className={styles.reached}>
              <circle
                className={styles.reachedHalo}
                cx={x(reached.day)}
                cy={y(reached.value)}
                r={14}
              />
              <circle
                className={styles.reachedDot}
                cx={x(reached.day)}
                cy={y(reached.value)}
                r={7}
              />
            </g>
          )}
        </svg>
      </div>
      <figcaption className={styles.edges} aria-hidden="true">
        <span>{edges[0]}</span>
        <span>{edges[1]}</span>
      </figcaption>
    </figure>
  );
}

// Done or not: the month's days as a small calendar, weeks from Sunday; practised days filled and
// the day it was done marked.
function MonthDays({
  path,
  startsOn,
  label,
}: {
  path: Extract<SummaryPath, { kind: 'days' }>;
  startsOn: string;
  label: string;
}) {
  const offset = new Date(`${startsOn}T00:00:00Z`).getUTCDay();
  return (
    <div className={styles.days} role="img" aria-label={label}>
      {path.days.map(({ day, practised }, i) => {
        const done = day === path.reachedDay;
        return (
          <span
            key={day}
            className={styles.day}
            data-state={done ? 'done' : practised ? 'practised' : undefined}
            style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
          >
            {done ? <Icon name="check" /> : <span className="num">{Number(day.slice(8, 10))}</span>}
          </span>
        );
      })}
    </div>
  );
}
