import { type KeyboardEvent, useEffect, useRef } from 'react';
import styles from './Wheel.module.css';

const ROW = 44;

type WheelProps = {
  values: number[];
  value: number;
  onChange: (value: number) => void;
  // Shown under the wheel and read by screen readers, such as "minutes".
  label: string;
  format?: (value: number) => string;
};

// A scroll wheel like a phone's clock (#69, chosen 16.11 over plus and minus buttons). Built here,
// without a library: a list that snaps to rows. It is also a spin button, so the arrow keys,
// Page Up and Down, Home and End change it, and screen readers announce the value.
export function Wheel({ values, value, onChange, label, format = String }: WheelProps) {
  const list = useRef<HTMLDivElement>(null);
  const settle = useRef<number | undefined>(undefined);
  const index = Math.max(0, values.indexOf(value));
  // The latest props, for the scroll handler that settles after the scrolling stops.
  const latest = useRef({ values, value, onChange });
  useEffect(() => {
    latest.current = { values, value, onChange };
  });

  // Follow the value when it changes from outside (keys, a tap, the first render).
  useEffect(() => {
    const el = list.current;
    if (el && Math.abs(el.scrollTop - index * ROW) > 1) el.scrollTop = index * ROW;
  }, [index]);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  function onScroll() {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const el = list.current;
      if (!el) return;
      const { values: all, value: current, onChange: change } = latest.current;
      const next = all[Math.min(all.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)))]!;
      if (next !== current) change(next);
    }, 90);
  }

  function step(by: number) {
    onChange(values[Math.min(values.length - 1, Math.max(0, index + by))]!);
  }

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, () => void> = {
      ArrowUp: () => step(-1),
      ArrowDown: () => step(1),
      PageUp: () => step(-10),
      PageDown: () => step(10),
      Home: () => onChange(values[0]!),
      End: () => onChange(values[values.length - 1]!),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      move();
    }
  }

  return (
    <div className={styles.box}>
      <div
        ref={list}
        className={styles.wheel}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        aria-valuemin={values[0]}
        aria-valuemax={values[values.length - 1]}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
      >
        <div className={styles.pad} />
        {values.map((option, i) => (
          <div
            key={option}
            className={i === index ? `${styles.row} ${styles.on}` : styles.row}
            aria-hidden="true"
            onClick={() => onChange(option)}
          >
            {format(option)}
          </div>
        ))}
        <div className={styles.pad} />
      </div>
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
