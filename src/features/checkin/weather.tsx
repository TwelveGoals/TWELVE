import styles from './CheckIn.module.css';

// Drawn weathers, storm to sun (24px grid, like the app's icons), one per feeling (1 to 5).
// Used by the check-in and the month summary (#120).
export const WEATHER = [
  <>
    <path d="M7 15a4 4 0 1 1 1-7.9A5 5 0 0 1 18 9a3.5 3.5 0 0 1-1 6.9" />
    <path d="M12 13l-2 4h3l-2 4" />
  </>,
  <>
    <path d="M7 14a4 4 0 1 1 1-7.9A5 5 0 0 1 18 8a3.5 3.5 0 0 1-1 6.9" />
    <path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3" />
  </>,
  <path d="M7 18a4 4 0 1 1 1-7.9A5 5 0 0 1 18 12a3.5 3.5 0 0 1-1 6.9z" />,
  <>
    <circle cx="9" cy="9" r="3" />
    <path d="M9 3v1.5M3 9h1.5M4.8 4.8l1 1M13.2 4.8l-1 1" />
    <path d="M10 19a3.5 3.5 0 1 1 .8-6.9A4.5 4.5 0 0 1 19 14a3 3 0 0 1-.8 5.9z" />
  </>,
  <g className={styles.sun}>
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
  </g>,
];
