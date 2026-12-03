import { useEffect, useRef, useState, type ElementType } from 'react';
import { prefersReducedMotion } from '@/shared/lib/motion';
import styles from './Typewriter.module.css';

// About 28 letters a second: still reads as typing, without making the reader wait
// (was 65 ms; Odelya, 1.12, #106).
export const CHAR_MS = 35;

type TypewriterProps = {
  text: string;
  as?: ElementType;
  className?: string;
  // False holds the typing (the space is already taken), for text that waits its turn.
  start?: boolean;
  // Called once, when the whole text is on screen.
  onDone?: () => void;
  // The whole text at once, as with reduced motion (the story's skip, #103).
  instant?: boolean;
};

// Text that types itself out, with a cursor. The full text is laid out underneath from the start,
// so the page does not jump, and screen readers get it at once. Reduced motion shows it whole.
// To retype for new text, give it a new key. A typing sound can hook in where a letter is added.
export function Typewriter({
  text,
  as: Tag = 'span',
  className,
  start = true,
  onDone,
  instant = false,
}: TypewriterProps) {
  const [letters] = useState(() => Array.from(text));
  const [count, setCount] = useState(() =>
    instant || prefersReducedMotion() ? letters.length : 0,
  );
  const done = count >= letters.length;
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    if (done) {
      onDoneRef.current?.();
      return;
    }
    if (!start) return;
    const timer = setTimeout(() => setCount((typed) => typed + 1), CHAR_MS);
    return () => clearTimeout(timer);
  }, [count, done, start]);

  return (
    <Tag className={className ? `${styles.type} ${className}` : styles.type}>
      <span className={done ? undefined : styles.ghost}>{text}</span>
      {!done && (
        <span className={styles.typed} aria-hidden="true">
          {letters.slice(0, count).join('')}
          {start && <span className={styles.cursor} />}
        </span>
      )}
    </Tag>
  );
}
