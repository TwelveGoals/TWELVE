import styles from './Backdrop.module.css';

// The three color blobs behind every screen, which the glass needs behind it (design system 2.0).
// Idea 2 of 18.11: they breathe, drifting and changing shape slowly, each on its own rhythm, so the
// glass above them feels alive. Still for those who asked for less motion.
export function Backdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <span className={styles.blob1} />
      <span className={styles.blob2} />
      <span className={styles.blob3} />
    </div>
  );
}
