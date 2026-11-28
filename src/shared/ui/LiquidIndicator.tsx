import { useEffect, useState, type CSSProperties } from 'react';
import styles from './LiquidIndicator.module.css';

type LiquidIndicatorProps = {
  // The selected slot, counted from the inline start (or the top). -1 hides the indicator.
  index: number;
  // How many equal slots the group has.
  count: number;
  // Where to start, for a group that mounts again on navigation (it then flows from there).
  from?: number;
  axis?: 'x' | 'y';
};

type State = { pos: number; dir: 'forward' | 'back' };

// The "liquid glass" selection behind a group of equal tabs (design system 2.0, motion).
// It flows to the selected slot: the leading edge moves first and the trailing edge follows,
// so it stretches like a drop of water on the way and settles with a small spring.
// The group sets its geometry with --liquid-pad, --liquid-gap, --liquid-inner and --liquid-size.
export function LiquidIndicator({ index, count, from, axis = 'x' }: LiquidIndicatorProps) {
  const [state, setState] = useState<State>({ pos: from ?? index, dir: 'forward' });

  // One frame later, so a group that just mounted at `from` still animates.
  useEffect(() => {
    if (index < 0) return;
    const frame = requestAnimationFrame(() =>
      setState((s) =>
        s.pos === index ? s : { pos: index, dir: index > s.pos ? 'forward' : 'back' },
      ),
    );
    return () => cancelAnimationFrame(frame);
  }, [index]);

  return (
    <span
      aria-hidden="true"
      className={axis === 'y' ? `${styles.blob} ${styles.y}` : styles.blob}
      data-dir={state.dir}
      data-hidden={index < 0 || undefined}
      style={{ '--i': Math.max(state.pos, 0), '--n': count } as CSSProperties}
    />
  );
}
