import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { CATEGORY_ICONS } from '@/features/journey/categoryIcons';
import { goalConditions, goalTarget, localName, challengeIn } from '@/features/journey/goalText';
import type { Library } from '@/features/journey/journeySetup';
import { gapWords } from '@/features/practice/gapWords';
import type { PracticeStation } from '@/features/practice/practice';
import {
  bestValue,
  type ClockUnit,
  daysInMonth,
  gapToTarget,
  reachedOn,
  roadProgress,
  sessionsInWeek,
  streakDays,
  toClock,
} from '@/domain/practice';
import { prefersReducedMotion } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/Icon';
import styles from './MonthView.module.css';

// The month at the top of home, built to match Miri's demo 5 ("log practice", chosen on 16.11 with
// Odelya; decided for home 18.11): the challenge with its category icon, the month as a ring of
// days with this week's sessions in the middle, the road from the month's first result to the
// goal's flag, the practice timer, and "I practised today". After a session the log screen sends
// { logged }: a glowing dot flies from the button to today on the ring, which glows, and the
// week's number bumps. Sessions after the goal was reached wear a gold ring (a bonus).

const CLOCK_UNITS = new Set(['seconds', 'minutes', 'hours']);

type Props = {
  station: PracticeStation;
  today: string;
  library: Library;
  logged: boolean;
  // The entering order of each part (--i), set by home's layout.
  order: (i: number) => CSSProperties;
  // Where each part sits in home's layout.
  areas: { head: string; month: string; side: string };
};

export function MonthView({ station, today, library, logged, order, areas }: Props) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const skill = library.skills.find((s) => s.id === station.skillId);
  const category = library.categories.find((c) => c.id === skill?.category_id);
  const code = category?.code ?? 'habits';
  const { title: challenge, own } = challengeIn(station.challenge, skill, language);
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${station.startsOn}T00:00:00Z`),
  );
  const goal = [goalTarget(station, library.units, t, language), ...goalConditions(station, t)]
    .filter(Boolean)
    .join(', ');
  const ctaRef = useRef<HTMLAnchorElement>(null);

  return (
    <>
      <header
        className={`${styles.head} ${styles.enter}`}
        style={{ ...order(0), gridArea: areas.head }}
      >
        <span className={styles.icon} aria-hidden="true">
          <Icon name={CATEGORY_ICONS[code] ?? 'sparkle'} />
        </span>
        <div>
          <h2 className={styles.title}>{challenge}</h2>
          {own && (
            <p className={styles.own}>
              “<bdi>{own}</bdi>”
            </p>
          )}
          <p className={styles.sub}>{goal ? t('home.now.goalLine', { month, goal }) : month}</p>
        </div>
      </header>

      <DaysRing
        station={station}
        today={today}
        library={library}
        month={month}
        logged={logged}
        ctaRef={ctaRef}
        style={{ ...order(1), gridArea: areas.month }}
      />

      <div className={`${styles.side} homeSide`} style={{ gridArea: areas.side }}>
        <RecordRoad station={station} library={library} month={month} style={order(2)} />
        <PracticeTimer plan={station.minutesPerSession ?? 30} style={order(3)} />
        <div data-slot="cta" className={styles.ctaCard} style={order(4)}>
          <p className={styles.ctaLine}>
            {station.logs.some((log) => log.practicedOn === today)
              ? t('home.now.todayDone')
              : t('home.now.todayOpen')}
          </p>
          <Link ref={ctaRef} to={paths.logPractice} className={`${styles.primary} ${styles.enter}`}>
            <Icon name="plusSpark" />
            {t('home.now.cta')}
          </Link>
        </div>
      </div>
    </>
  );
}

const R = 112;
const CENTER = 130;

function DaysRing({
  station,
  today,
  library,
  month,
  logged,
  ctaRef,
  style,
}: {
  station: PracticeStation;
  today: string;
  library: Library;
  month: string;
  logged: boolean;
  ctaRef: React.RefObject<HTMLAnchorElement | null>;
  style: CSSProperties;
}) {
  const { t } = useTranslation();
  const unit = library.units.find((u) => u.id === station.unitId);
  const lower = unit?.lower_is_harder ?? false;
  const total = daysInMonth(station.startsOn);
  const todayNumber = Number(today.slice(8, 10));
  const days = new Set(station.logs.map((log) => log.practicedOn));
  const reachedDay = station.result === 'reached' ? reachedOn(station, lower, station.logs) : null;
  const plan = station.sessionsPerWeek ?? 0;
  const week = sessionsInWeek(
    station.logs.map((log) => log.practicedOn),
    today,
  );
  const loggedToday = days.has(today);
  const reached = station.result === 'reached';

  // After a session: the dot flies, then today lights up, the ring glows and the number bumps.
  const [landed, setLanded] = useState(!logged);
  const todayRef = useRef<SVGCircleElement>(null);
  useEffect(() => {
    if (landed) return;
    const from = ctaRef.current?.getBoundingClientRect();
    const reduced = prefersReducedMotion();
    let dot: HTMLDivElement | null = null;
    // After the cards have come in, so the button and the ring stand still.
    const start = window.setTimeout(() => {
      const to = todayRef.current?.getBoundingClientRect();
      const fromNow = ctaRef.current?.getBoundingClientRect() ?? from;
      if (reduced || !to || !fromNow || typeof document.body.animate !== 'function') {
        setLanded(true);
        return;
      }
      dot = document.createElement('div');
      dot.className = styles.flyDot!;
      // The dot lives on the page, outside home: it takes the category's colors along.
      const colors = getComputedStyle(todayRef.current!);
      dot.style.setProperty('--cat', colors.getPropertyValue('--cat'));
      dot.style.setProperty('--cat-grad', colors.getPropertyValue('--cat-grad'));
      const sx = fromNow.left + fromNow.width / 2 - 9;
      const sy = fromNow.top - 9;
      const ex = to.left + to.width / 2 - 9;
      const ey = to.top + to.height / 2 - 9;
      Object.assign(dot.style, { left: `${sx}px`, top: `${sy}px` });
      document.body.appendChild(dot);
      dot.animate(
        [
          { transform: 'translate(0, 0) scale(0.6)' },
          {
            transform: `translate(${(ex - sx) * 0.4}px, ${(ey - sy) * 0.5 - 80}px) scale(1.3)`,
          },
          { transform: `translate(${ex - sx}px, ${ey - sy}px) scale(1)` },
        ],
        { duration: 850, easing: 'cubic-bezier(.5,0,.3,1)' },
      ).onfinish = () => {
        dot?.remove();
        setLanded(true);
      };
    }, 700);
    return () => {
      window.clearTimeout(start);
      dot?.remove();
    };
  }, [landed, ctaRef]);
  const celebrating = logged && landed && !prefersReducedMotion();

  const left = plan - week;
  const more = t('home.now.more', { count: left });
  const ordinal = t(`home.now.ordinal.${Math.min(Math.max(week, 1), 8)}` as 'home.now.ordinal.1', {
    count: week,
  });
  let line: ReactNode;
  const b = { b: <b /> };
  if (reached) line = <Trans i18nKey="home.now.line.reached" values={{ month }} components={b} />;
  else if (left < 0)
    line = <Trans i18nKey="home.now.line.over" values={{ count: week }} components={b} />;
  else if (left === 0)
    line = <Trans i18nKey="home.now.line.complete" values={{ count: week, plan }} components={b} />;
  else if (loggedToday)
    line = <Trans i18nKey="home.now.line.loggedToday" values={{ ordinal, more }} components={b} />;
  else
    line = (
      <Trans
        i18nKey="home.now.line.progress"
        values={{ count: week, plan, left: t('home.now.left', { count: left }) }}
        components={b}
      />
    );

  return (
    <section
      className={`${styles.card} ${styles.monthCard} ${styles.enter}`}
      style={style}
      aria-label={t('home.now.ringLabel', { count: week, plan, month })}
    >
      <svg className={styles.month} viewBox="0 0 260 260" aria-hidden="true">
        <circle
          className={`${styles.glowRing} ${celebrating ? styles.glowOn : ''}`}
          cx={CENTER}
          cy={CENTER}
          r={R}
        />
        <circle className={styles.track} cx={CENTER} cy={CENTER} r={R} />
        {Array.from({ length: total }, (_, i) => {
          const d = i + 1;
          const date = `${station.startsOn.slice(0, 8)}${String(d).padStart(2, '0')}`;
          const isToday = d === todayNumber;
          const done = days.has(date) && (!isToday || landed);
          const angle = -Math.PI / 2 + (i / total) * 2 * Math.PI;
          const classes = [
            styles.day,
            done && styles.done,
            done && reachedDay != null && date > reachedDay && styles.bonus,
            d > todayNumber && styles.future,
            isToday && styles.today,
            isToday && celebrating && styles.pop,
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <circle
              key={d}
              ref={isToday ? todayRef : undefined}
              className={classes}
              cx={CENTER + R * Math.cos(angle)}
              cy={CENTER + R * Math.sin(angle)}
              r={isToday ? 8.5 : 6.5}
            />
          );
        })}
        <text className={styles.weekLabel} x={CENTER} y="94" textAnchor="middle">
          {t('home.now.weekLabel')}
        </text>
        <text
          className={`${styles.ringNum} ${celebrating ? styles.bump : ''}`}
          x={CENTER}
          y="146"
          textAnchor="middle"
          direction="ltr"
        >
          {`${week}/${plan}`}
        </text>
        {week > plan && (
          <path className={styles.extra} d="M186 104l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />
        )}
        <text className={styles.ringSub} x={CENTER} y="176" textAnchor="middle">
          {t('home.now.sessionsLabel')}
        </text>
      </svg>
      <div className={styles.legend}>
        <span>
          <i className={styles.keyDone} />
          {t('home.now.legend.trained')}
        </span>
        {reachedDay != null && (
          <span>
            <i className={styles.keyBonus} />
            {t('home.now.legend.bonus')}
          </span>
        )}
        <span>
          <i className={styles.keyNone} />
          {t('home.now.legend.none')}
        </span>
      </div>
      <p className={styles.line}>{line}</p>
    </section>
  );
}

// The road from the month's first result to the goal's flag, with the best so far on it.
function RecordRoad({
  station,
  library,
  month,
  style,
}: {
  station: PracticeStation;
  library: Library;
  month: string;
  style: CSSProperties;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  if (station.metricType === 'done' || station.metricType == null || !station.target) return null;

  const unit = library.units.find((u) => u.id === station.unitId);
  const lower = unit?.lower_is_harder ?? false;
  const clockUnit =
    (station.metricType === 'time' || station.metricType === 'duration') &&
    CLOCK_UNITS.has(unit?.code ?? '')
      ? (unit!.code as ClockUnit)
      : null;
  const target = station.target;

  let first: number | null;
  let best: number | null;
  if (station.metricType === 'streak') {
    const qualifying = station.logs
      .filter((log) => station.conditions.every((c) => log.conditionsMet.includes(c)))
      .map((log) => log.practicedOn);
    best = streakDays(qualifying, unit?.code === 'days_in_a_row');
    first = 0;
  } else {
    const measured = [...station.logs]
      .filter((log) => log.value != null)
      .sort((a, b) => a.practicedOn.localeCompare(b.practicedOn));
    first = measured[0]?.value ?? null;
    best = bestValue(
      measured.map((log) => log.value),
      lower,
    );
  }

  const show = (value: number) => {
    if (clockUnit) {
      const [major, minor] = toClock(value, clockUnit);
      return `${major}:${String(minor).padStart(2, '0')}`;
    }
    return new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(value);
  };
  const title = lower
    ? t('home.now.record.fastest', { month })
    : t('home.now.record.best', { month });
  const b = { b: <b /> };

  if (first == null || best == null || (station.metricType === 'streak' && best === 0)) {
    return (
      <div
        data-slot="record"
        className={`${styles.card} ${styles.record} ${styles.enter}`}
        style={style}
      >
        <p className={styles.recTitle}>{title}</p>
        <p className={styles.recNote}>{t('home.now.record.empty')}</p>
      </div>
    );
  }

  const progress = roadProgress(first, best, target, lower);
  const reached = progress >= 1;
  const gap = gapWords(
    gapToTarget(best, target, lower),
    { clockUnit, lower, unitName: unit ? localName(unit, language) : '', language: i18n.language },
    t,
  );
  const at = `${progress * 100}%`;

  return (
    <div
      data-slot="record"
      className={`${styles.card} ${styles.record} ${styles.enter}`}
      style={style}
    >
      <p className={styles.recTitle}>{title}</p>
      <div className={styles.road}>
        <div className={styles.fill} style={{ inlineSize: at }} />
        <span className={styles.startVal}>
          <bdi>{show(first)}</bdi>
        </span>
        <div className={styles.me} style={{ insetInlineStart: at }}>
          <b dir="ltr">{show(best)}</b>
        </div>
        <div className={styles.flag}>
          <svg
            viewBox="0 0 22 26"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M3 25V2" />
            <path d="M3 3h15l-3 5 3 5H3" className={styles.flagCloth} />
          </svg>
          <span>
            <bdi>{show(target)}</bdi>
          </span>
        </div>
      </div>
      <p className={styles.recNote}>
        {reached ? (
          <Trans i18nKey="home.now.record.reached" components={b} />
        ) : (
          <Trans i18nKey="home.now.record.gap" values={{ gap }} components={b} />
        )}
      </p>
    </div>
  );
}

const TIMER_KEY = 'twelve:timer';

// The start time stays on the device, so the timer survives closing the app (decision 5 of #69).
function readStart() {
  try {
    const value = Number(localStorage.getItem(TIMER_KEY));
    return value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeStart(value: number | null) {
  try {
    if (value == null) localStorage.removeItem(TIMER_KEY);
    else localStorage.setItem(TIMER_KEY, String(value));
  } catch {
    // Without storage the timer still runs while the screen is open.
  }
}

const TIMER_LENGTH = 2 * Math.PI * 36;

function PracticeTimer({ plan, style }: { plan: number; style: CSSProperties }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [startedAt, setStartedAt] = useState<number | null>(readStart);
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (startedAt == null) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [startedAt]);

  const running = startedAt != null;
  const seconds = running ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const share = Math.min(1, seconds / (plan * 60));
  const leftMinutes = Math.ceil((plan * 60 - seconds) / 60);

  const start = () => {
    const at = Date.now();
    writeStart(at);
    setNow(at);
    setStartedAt(at);
    setOpen(true);
  };
  const cancel = () => {
    writeStart(null);
    setStartedAt(null);
    setOpen(false);
  };
  const finish = () => {
    // From the clock itself, not the last tick shown.
    const minutes = Math.max(1, Math.round((Date.now() - (startedAt ?? Date.now())) / 60_000));
    cancel();
    void navigate(paths.logPractice, { state: { timerMinutes: minutes } });
  };

  return (
    <div
      data-slot="timer"
      className={`${styles.card} ${styles.timerCard} ${running ? styles.running : ''} ${styles.enter}`}
      style={style}
    >
      <svg className={styles.timer} viewBox="0 0 86 86" aria-hidden="true">
        <defs>
          <linearGradient id="home-timer-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4f2fd6" />
            <stop offset="1" stopColor="#a98bfa" />
          </linearGradient>
        </defs>
        <circle className={styles.timerBg} cx="43" cy="43" r="36" />
        <circle
          className={styles.timerFg}
          cx="43"
          cy="43"
          r="36"
          strokeDasharray={TIMER_LENGTH.toFixed(0)}
          strokeDashoffset={(TIMER_LENGTH * (1 - share)).toFixed(1)}
        />
        <text x="43" y="50" textAnchor="middle" direction="ltr">
          {clock}
        </text>
      </svg>
      <div className={styles.timerInfo}>
        <b>{running ? t('home.now.timer.running') : t('home.now.timer.title')}</b>
        <span role="status">
          {!running
            ? t('home.now.timer.hint')
            : seconds >= plan * 60
              ? t('home.now.timer.over', { count: plan })
              : t('home.now.timer.left', { count: leftMinutes })}
        </span>
        <div className={styles.timerBtns}>
          {running ? (
            <>
              <button type="button" className={styles.stop} onClick={finish}>
                {t('home.now.timer.done')}
              </button>
              <button type="button" onClick={() => setOpen(true)}>
                {t('home.now.timer.show')}
              </button>
            </>
          ) : (
            <button type="button" onClick={start}>
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                width="14"
                height="14"
                aria-hidden="true"
              >
                <path d="M7 5v14l12-7z" />
              </svg>
              {t('home.now.timer.start')}
            </button>
          )}
        </div>
      </div>
      {running &&
        open &&
        createPortal(
          <>
            <div className={styles.timerScrim} aria-hidden="true" onClick={() => setOpen(false)} />
            <section
              className={styles.timerWindow}
              role="dialog"
              aria-modal="true"
              aria-label={t('home.now.timer.running')}
            >
              <svg className={styles.bigTimer} viewBox="0 0 220 220" aria-hidden="true">
                <defs>
                  <linearGradient id="big-timer-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#4f2fd6" />
                    <stop offset="0.6" stopColor="#7b5cf5" />
                    <stop offset="1" stopColor="var(--cat, #a98bfa)" />
                  </linearGradient>
                </defs>
                <circle className={styles.bigBg} cx="110" cy="110" r="96" />
                <circle
                  className={styles.bigFg}
                  cx="110"
                  cy="110"
                  r="96"
                  strokeDasharray={BIG_LENGTH.toFixed(0)}
                  strokeDashoffset={(BIG_LENGTH * (1 - share)).toFixed(1)}
                />
                <circle
                  className={styles.bigDot}
                  cx={110 + 96 * Math.sin(share * 2 * Math.PI)}
                  cy={110 - 96 * Math.cos(share * 2 * Math.PI)}
                  r="8"
                />
              </svg>
              <div className={styles.bigClock}>
                <b className="num" dir="ltr">
                  {clock}
                </b>
                <span>{t('home.now.timer.of', { count: plan })}</span>
              </div>
              <p className={styles.bigLeft} role="status">
                {seconds >= plan * 60
                  ? t('home.now.timer.over', { count: plan })
                  : t('home.now.timer.left', { count: leftMinutes })}
              </p>
              <div className={styles.bigBtns}>
                <button type="button" className={styles.bigDone} onClick={finish}>
                  {t('home.now.timer.done')}
                </button>
                <button type="button" onClick={() => setOpen(false)}>
                  {t('home.now.timer.hide')}
                </button>
                <button type="button" onClick={cancel}>
                  {t('home.now.timer.cancel')}
                </button>
              </div>
            </section>
          </>,
          document.body,
        )}
    </div>
  );
}

const BIG_LENGTH = 2 * Math.PI * 96;

const PARTICLES = 14;

// A few soft dots in the category's color, rising slowly behind home (as in demo 5 and step 3).
export function Particles() {
  return (
    <div className={styles.particles} aria-hidden="true">
      {Array.from({ length: PARTICLES }, (_, i) => (
        <span
          key={i}
          style={
            {
              '--left': `${(i * 71) % 100}%`,
              '--size': `${3 + ((i * 7) % 6)}px`,
              '--drift': `${((i % 5) - 2) * 18}px`,
              '--duration': `${9 + ((i * 3) % 8)}s`,
              '--delay': `-${(i * 1.3).toFixed(1)}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
