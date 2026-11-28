import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/shared/ui/Icon';
import styles from './LogPractice.module.css';

type CelebrationProps = {
  kind: 'reached' | 'record' | 'week';
  kicker: string;
  title: string;
  text: string;
  // Only the goal reached waits for the user; the short moments move on by themselves.
  button?: string;
  onDone: () => void;
  // The challenge's colors (--cat, --cat-grad), which the page does not have outside the card.
  style: CSSProperties;
};

const PIECES = 36;

// The moment after a save (#69, chosen 16.11). The goal reached for the first time: a medal and a
// burst of color. A new best or a full week: a short moment with its own icon, rings spreading
// out. Ordinary sessions get none here; the home ring celebrates them.
export function Celebration({
  kind,
  kicker,
  title,
  text,
  button,
  onDone,
  style,
}: CelebrationProps) {
  // On the page itself: inside the glass card a fixed layer would be held to the card's box.
  return createPortal(
    <div className={styles.moment} role="status" style={style}>
      {kind === 'reached' && (
        <div className={styles.burst} aria-hidden="true">
          {Array.from({ length: PIECES }, (_, i) => {
            const angle = (i / PIECES) * Math.PI * 2;
            const distance = 120 + ((i * 37) % 120);
            return (
              <span
                key={i}
                className={styles.piece}
                style={
                  {
                    '--x': `${Math.cos(angle) * distance}px`,
                    '--y': `${Math.sin(angle) * distance}px`,
                    '--turn': `${(i * 47) % 360}deg`,
                    '--delay': `${(i % 6) * 30}ms`,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      )}
      <div
        className={kind === 'reached' ? `${styles.disc} ${styles.medal}` : styles.disc}
        aria-hidden="true"
      >
        <i className={styles.ripple} />
        <i className={styles.ripple} />
        <Icon name={kind === 'reached' ? 'trophy' : kind === 'record' ? 'bolt' : 'calendarCheck'} />
      </div>
      <p className={styles.momentKicker}>{kicker}</p>
      <h2 className={styles.momentTitle}>{title}</h2>
      <p className={styles.momentText}>{text}</p>
      {button && (
        <button type="button" className={styles.save} onClick={onDone} autoFocus>
          {button}
        </button>
      )}
    </div>,
    document.body,
  );
}
