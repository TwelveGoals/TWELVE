import styles from './Backdrop.module.css';

// The three color blobs behind every screen, which the glass needs behind it (design system 2.0).
// Idea 2 of 18.11: they breathe, drifting and changing shape slowly, each on its own rhythm, so the
// glass above them feels alive. Still for those who asked for less motion.
//
// Flowing wave lines (Miri, 19.11, option C of the wave demo): a pair at the top, in the empty band
// above the cards, and a pair at the bottom, so the middle stays clear. Each line has a soft glow of
// its own color behind it.
export function Backdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <span className={styles.blob1} />
      <span className={styles.blob2} />
      <span className={styles.blob3} />
      <Waves className={styles.wavesTop} lines={TOP} />
      <Waves className={styles.wavesBottom} lines={BOTTOM} />
    </div>
  );
}

const WIDTH = 1400;

// A sine wave wider than the screen, so it can flow sideways without its ends showing.
function wave(y: number, amplitude: number, crests: number, phase: number) {
  const from = -200;
  const to = WIDTH + 200;
  const steps = 120;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    const yy = y + amplitude * Math.sin((x / WIDTH) * crests * 2 * Math.PI + phase);
    d += `${i ? ' L' : 'M'}${x.toFixed(1)} ${yy.toFixed(1)}`;
  }
  return d;
}

type Line = { d: string; color: 1 | 2 | 3; reverse?: boolean };

const TOP: Line[] = [
  { d: wave(100, 40, 2, 0), color: 1 },
  { d: wave(136, 40, 2, 1.7), color: 2, reverse: true },
];

const BOTTOM: Line[] = [
  { d: wave(170, 52, 2, 1.7), color: 2, reverse: true },
  { d: wave(206, 52, 2, 3.4), color: 3 },
];

function Waves({ className, lines }: { className: string | undefined; lines: Line[] }) {
  return (
    <svg className={className} viewBox={`0 0 ${WIDTH} 300`} preserveAspectRatio="none">
      {lines.map((line, i) => (
        <g
          key={i}
          className={`${styles.wave} ${styles[`c${line.color}`]} ${line.reverse ? styles.reverse : ''}`}
          style={{ animationDuration: `${11 + i * 3}s` }}
        >
          <path className={styles.glow} d={line.d} />
          <path className={styles.line} d={line.d} />
        </g>
      ))}
    </svg>
  );
}
