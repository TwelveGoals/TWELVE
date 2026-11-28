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
      <svg className={styles.ring} viewBox="0 0 200 200">
        <circle className={styles.ringTrack} cx="100" cy="100" r="86" />
        {Array.from({ length: 12 }, (_, i) => {
          const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
          return (
            <circle
              key={i}
              cx={100 + 86 * Math.cos(angle)}
              cy={100 + 86 * Math.sin(angle)}
              r={i === 0 ? 9 : 6}
              className={i === 0 ? styles.ringNow : undefined}
            />
          );
        })}
      </svg>
    </div>
  );
}
