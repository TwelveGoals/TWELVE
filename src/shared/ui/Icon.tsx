import styles from './Icon.module.css';

// Line icons from the design system: 24px grid, 1.8 stroke, no fill, current text color.
const ICONS = {
  home: <path d="M4 11.5 12 4l8 7.5M6 10v9h12v-9" />,
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c0-4 3.4-6 7.5-6s7.5 2 7.5 6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  trophy: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 20h8M10 17h4" />
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M17 14c2.4 0 4 1.7 4 4" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  // Skill categories (#51)
  dumbbell: <path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" />,
  mountain: (
    <>
      <path d="m3 19 6-9 4 5 3-4 5 8z" />
      <circle cx="17" cy="6" r="2" />
    </>
  ),
  chat: (
    <>
      <path d="M4 6h10v8H8l-4 3z" />
      <path d="M14 10h6v8l-3-2h-5v-2" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V6l10-2v12" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="16" r="2" />
    </>
  ),
  palette: (
    <>
      <path d="M12 4a8 8 0 1 0 0 16c1 0 1.5-.8 1.2-1.7-.4-1.1.3-2.3 1.5-2.3H17a3 3 0 0 0 3-3c0-5-3.6-9-8-9z" />
      <circle cx="8" cy="11" r="1" />
      <circle cx="11" cy="8" r="1" />
      <circle cx="15" cy="9" r="1" />
    </>
  ),
  pot: (
    <path d="M5 11h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6zM3 11h18M9 4c0 2 2 2 2 4M14 4c0 2 2 2 2 4" />
  ),
  brain: (
    <path d="M9 5a3 3 0 0 0-3 3 3 3 0 0 0-1 5 3 3 0 0 0 3 4 2 2 0 0 0 4 0V6a2 2 0 0 0-3-1zM15 5a3 3 0 0 1 3 3 3 3 0 0 1 1 5 3 3 0 0 1-3 4 2 2 0 0 1-4 0" />
  ),
  code: <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13 6l-2 12" />,
  sparkle: (
    <>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  // Practice logging (#69): log a session, a new best, a full week.
  plusSpark: (
    <>
      <path d="M10 6v12M4 12h12" />
      <path d="M19 2.5v4M17 4.5h4" />
    </>
  ),
  bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  calendarCheck: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M8 3v4M16 3v4M8.5 13.5l2.5 2.5 4.5-5" />
    </>
  ),
  // Show or hide a password, invite friends (#91).
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.5 7.2C3.9 8.9 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.4-1.1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
    </>
  ),
  share: (
    <>
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
      <path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12" />
    </>
  ),
  // The bell (#92).
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  // Settings (31.12): an 8-tooth gear around a hole.
  gear: (
    <>
      <path d="M18.7 10.0 L21.3 10.2 L21.3 13.8 L18.7 14.0 L18.2 15.3 L19.9 17.3 L17.3 19.9 L15.3 18.2 L14.0 18.7 L13.8 21.3 L10.2 21.3 L10.0 18.7 L8.7 18.2 L6.7 19.9 L4.1 17.3 L5.8 15.3 L5.3 14.0 L2.7 13.8 L2.7 10.2 L5.3 10.0 L5.8 8.7 L4.1 6.7 L6.7 4.1 L8.7 5.8 L10.0 5.3 L10.2 2.7 L13.8 2.7 L14.0 5.3 L15.3 5.8 L17.3 4.1 L19.9 6.7 L18.2 8.7z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="8" cy="17" r="2.2" />
    </>
  ),
  // The install screen (31.12): a phone, and "add to home screen".
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M11 18h2" />
    </>
  ),
  addSquare: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </>
  ),
  menu: (
    <>
      <circle cx="12" cy="5.5" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="12" cy="18.5" r="1.3" />
    </>
  ),
};

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName;
  className?: string;
};

// Decorative: the surrounding control carries the accessible name.
export function Icon({ name, className }: IconProps) {
  return (
    <svg
      className={className ? `${styles.icon} ${className}` : styles.icon}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
