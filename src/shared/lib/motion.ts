import { useEffect, useRef, useState } from 'react';

// The user asked the system for less motion: show the end state instead of animating.
export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

// Entering a screen (idea 1 of 18.11): cards come in one after another, rings and bars fill, numbers
// count up. These mirror --stagger and --dur-count in tokens.css, for the numbers counted in code.
export const STAGGER_MS = 60;
export const COUNT_MS = 700;

// A number that counts up from 0 (or from start, or from its last value) to the target, easing out.
// For those who asked for less motion, and where frames are not available, it is the target at once.
export function useCountUp(target: number, delayMs = 0, start = 0) {
  const [reduced] = useState(
    () => prefersReducedMotion() || typeof requestAnimationFrame === 'undefined',
  );
  const [value, setValue] = useState(start);
  const from = useRef(start);

  useEffect(() => {
    if (reduced) return;
    const begin = from.current;
    const start = performance.now() + delayMs;
    let frame = 0;
    const tick = () => {
      // The clock is read here, not from the frame's argument, so both come from the same origin.
      const progress = Math.min(1, Math.max(0, (performance.now() - start) / COUNT_MS));
      const next = begin + (target - begin) * (1 - (1 - progress) ** 3);
      from.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delayMs, reduced]);

  return reduced ? target : value;
}
