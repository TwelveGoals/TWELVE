import { type CSSProperties, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type { TFunction } from 'i18next';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { goalSentence, localName } from '@/features/journey/goalText';
import {
  type Library,
  type SetupJourney,
  useJourneyStatus,
  useSkillLibrary,
} from '@/features/journey/journeySetup';
import {
  type JourneyMonth,
  type PracticeStation,
  usePracticeStatus,
} from '@/features/practice/practice';
import { daysUntil, localDate, nextJourneyStart } from '@/domain/journeyStart';
import {
  addDays,
  bestValue,
  type ClockUnit,
  daysLeft,
  goalProgress,
  openCheckinWeek,
  plannedHours,
  streakDays,
  toClock,
} from '@/domain/practice';
import { useAppNow } from '@/shared/lib/clock';
import { COUNT_MS, STAGGER_MS, useCountUp } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/Icon';
import { PageHeader } from '@/shared/ui/PageHeader';
import { type Pace, useCheckinDone, usePace } from './home';
import styles from './HomePage.module.css';

// Home (#70, decisions of 18.11, Odelya). Before the journey starts: the setup card of #64 and #66.
// From the 1st, the current month as in the responsive mockup, without the aside (the milestone
// feed and the cohort come in sprint 6) and without the daily bars:
// - the goal, with a ring of the month's best toward it, which pops after an ordinary session;
// - days left and sessions so far; "your pace" with one wording per tone (rule 6), on track in the
//   success color, and none on the 1st;
// - practice hours; the weekly check-in while it is open (Friday to Tuesday);
// - on the 1st, a line while last month can still be logged; an empty month said plainly;
// - the 12 stations strip at the end.
// Entering (idea 1 of 18.11): the cards come in one after another, then the ring, the hours bar and
// the numbers fill. The screen responds to the month (idea 4): this month's station pulses on the
// strip; the pace card shimmers sea blue on track and warms in gold with a gap; after a session the
// ring fills from where it was and the sessions number bumps; a reached goal's ring glows in the
// goal's gradient. Nothing moves for those who asked for less motion.
export function HomePage() {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const { data: status } = useJourneyStatus(session);
  const { data: library } = useSkillLibrary(session?.user.id);
  const appNow = useAppNow();

  const title = <PageHeader title={t('nav.home')} />;
  if (!status) return title;

  const { journey, timeZone } = status;
  const now = appNow();
  const today = localDate(now, timeZone);

  if (!journey || today < journey.startsOn) {
    const startsOn = journey?.startsOn ?? nextJourneyStart(now, timeZone);
    return (
      <>
        {title}
        <SetupCard
          journey={journey}
          startsOn={startsOn}
          daysLeft={daysUntil(startsOn, now, timeZone)}
          library={library}
          language={i18n.language}
        />
      </>
    );
  }

  return (
    <>
      {title}
      <MonthHome today={today} library={library} />
    </>
  );
}

// Formats a date of the form YYYY-MM-DD, read as a calendar day (no time zone shift).
function formatDay(day: string, language: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

// The challenge in words: the user's own wording, or the skill's description.
function challengeOf(
  station: { challenge: string | null; skillId: string | null },
  library: Library,
  language: string,
) {
  const skill = library.skills.find((s) => s.id === station.skillId);
  return (
    station.challenge ??
    (skill
      ? ((language === 'he' ? skill.description_he : skill.description_en) ??
        localName(skill, language))
      : '')
  );
}

// Before the 1st (decisions of 10.11 and 12.11): an invitation to set up the first month with the
// days left to confirm it, or the confirmed goal, which can still change until the day before.
function SetupCard({
  journey,
  startsOn,
  daysLeft: left,
  library,
  language,
}: {
  journey: SetupJourney | null;
  startsOn: string;
  daysLeft: number;
  library: Library | undefined;
  language: string;
}) {
  const { t, i18n } = useTranslation();
  const lang = language === 'he' ? 'he' : 'en';
  const dayMonth = formatDay(startsOn, i18n.language, { day: 'numeric', month: 'long' });
  const month = formatDay(startsOn, i18n.language, { month: 'long' });
  const station = journey?.station;

  if (station?.confirmedAt) {
    const lastDay = formatDay(addDays(startsOn, -1), i18n.language, {
      day: 'numeric',
      month: 'long',
    });
    const sentence = library
      ? goalSentence(challengeOf(station, library, lang), station, library.units, t, lang)
      : '';
    return (
      <div className={styles.setup}>
        <h2 className={styles.title}>{t('home.setup.readyTitle', { date: dayMonth })}</h2>
        <p className={styles.goal}>{sentence}</p>
        <p className={styles.note}>
          {t('home.setup.changeUntil', { until: lastDay, date: dayMonth })}
        </p>
        <Link to={paths.journeySetupGoal} className={styles.secondary}>
          {t('home.setup.change')}
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.setup}>
      <h2 className={styles.title}>{t('journeySetup.startsOn', { date: dayMonth })}</h2>
      <p>{t('home.setup.text')}</p>
      <p className={styles.badge}>
        <Icon name="calendar" />
        {t('home.setup.daysLeft', { month, count: left })}
      </p>
      <Link to={paths.journeySetup} className={styles.primary}>
        {journey ? t('home.setup.continue') : t('home.setup.start')}
      </Link>
    </div>
  );
}

const CLOCK_UNITS = new Set(['seconds', 'minutes', 'hours']);

// The place of an element in the entering order (--i, used by .enter and the fills).
const order = (i: number) => ({ '--i': i }) as CSSProperties;

// When a card's numbers start counting: as the card has nearly arrived.
const fillDelay = (i: number) => i * STAGGER_MS + COUNT_MS / 3;

function MonthHome({ today, library }: { today: string; library: Library | undefined }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'he' ? 'he' : 'en';
  const { data: session } = useSession();
  const monthStart = `${today.slice(0, 8)}01`;
  const { data: status } = usePracticeStatus(session, monthStart);
  const current = status?.current ?? null;
  const confirmed = current?.confirmedAt ? current : null;
  const { data: pace } = usePace(confirmed?.id);

  // A session just logged (the log screen sends { logged }): the ring pops once.
  const location = useLocation();
  const navigate = useNavigate();
  const [pop] = useState(() => Boolean((location.state as { logged?: string } | null)?.logged));
  useEffect(() => {
    if (pop) void navigate(location.pathname, { replace: true, state: null });
  }, [pop, navigate, location.pathname]);

  if (!status || !library) return null;

  const month = formatDay(monthStart, i18n.language, { month: 'long' });
  const skill = library.skills.find((s) => s.id === current?.skillId);
  const previous = status.previous;
  const previousOpen =
    today === monthStart && Boolean(previous?.confirmedAt) && previous?.result == null;

  return (
    <div className={styles.page} data-motion="own">
      <div className={styles.enter} style={order(0)}>
        {current && (
          <p className={styles.kicker}>
            {t('home.month.kicker', { index: current.monthIndex, month })}
          </p>
        )}
        <h2 className={styles.skill}>{skill ? localName(skill, lang) : month}</h2>
      </div>

      {previousOpen && previous && (
        <p className={`${styles.previous} ${styles.enter}`} style={order(1)}>
          <Icon name="clock" />
          {t('home.previous', {
            month: formatDay(previous.startsOn, i18n.language, { month: 'long' }),
          })}
        </p>
      )}

      {confirmed ? (
        <MonthCards
          station={confirmed}
          today={today}
          library={library}
          pace={pace ?? null}
          pop={pop}
          journeyStartsOn={status.journeyStartsOn}
        />
      ) : (
        <div className={`${styles.empty} ${styles.enter}`} style={order(1)}>
          <p>{t('home.setup.empty', { month })}</p>
          <p className={styles.emptyNote}>{t('home.emptyNote')}</p>
        </div>
      )}

      <StationStrip months={status.months} monthStart={monthStart} t={t} />
    </div>
  );
}

function MonthCards({
  station,
  today,
  library,
  pace,
  pop,
  journeyStartsOn,
}: {
  station: PracticeStation;
  today: string;
  library: Library;
  pace: Pace | null;
  pop: boolean;
  journeyStartsOn: string | null;
}) {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const lang = i18n.language === 'he' ? 'he' : 'en';
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(value);
  const unit = library.units.find((u) => u.id === station.unitId);
  const lower = unit?.lower_is_harder ?? false;
  const reached = station.result === 'reached';

  // The month's best toward the goal.
  const qualifying = station.logs.filter((log) =>
    station.conditions.every((c) => log.conditionsMet.includes(c)),
  );
  const best =
    station.metricType === 'streak'
      ? streakDays(
          qualifying.map((log) => log.practicedOn),
          unit?.code === 'days_in_a_row',
        )
      : bestValue(
          station.logs.map((log) => log.value),
          lower,
        );
  const progress = goalProgress({
    metricType: station.metricType,
    target: station.target,
    lowerIsHarder: lower,
    best,
    reached,
  });
  let center: string;
  let centerLabel = t('home.goal.best');
  if (station.metricType === 'done') {
    center = reached ? '✓' : '–';
    centerLabel = reached ? t('home.goal.done') : t('home.goal.notYet');
  } else if (best == null) {
    center = '–';
  } else if (station.metricType === 'streak') {
    center = number(best);
    centerLabel = t('home.goal.days');
  } else if (unit && CLOCK_UNITS.has(unit.code)) {
    const [major, minor] = toClock(best, unit.code as ClockUnit);
    center = `${major}:${String(minor).padStart(2, '0')}`;
  } else {
    center = number(best, 2);
  }

  const sentence = goalSentence(
    challengeOf(station, library, lang),
    station,
    library.units,
    t,
    lang,
  );
  const left = daysLeft(station.startsOn, today);
  const loggedMinutes = station.logs.reduce((sum, log) => sum + log.minutes, 0);
  const planHours = plannedHours(
    station.startsOn,
    station.sessionsPerWeek ?? 0,
    station.minutesPerSession ?? 0,
  );
  const hoursShare = planHours ? Math.min(1, loggedMinutes / 60 / planHours) : 0;

  // After a session (pop), the ring and the sessions number go on from where home last showed them.
  const memoryKey = `twelve:home:${station.id}`;
  const [before] = useState(() => (pop ? readMemory(memoryKey) : null));
  const doneNow = pace?.done ?? station.logs.length;
  useEffect(() => {
    writeMemory(memoryKey, { progress, done: doneNow });
  }, [memoryKey, progress, doneNow]);

  // The numbers count up as their card arrives.
  const shownLeft = Math.round(useCountUp(left, fillDelay(2)));
  const shownDone = Math.round(
    useCountUp(pace?.done ?? station.logs.length, fillDelay(3), before?.done ?? 0),
  );
  const shownPlanned = Math.round(useCountUp(pace?.planned ?? 0, fillDelay(3)));
  const shownHours = Math.round(useCountUp(loggedMinutes / 60, fillDelay(5)) * 10) / 10;

  const week = openCheckinWeek(today);
  const weekInJourney =
    week != null && journeyStartsOn != null && addDays(week, 6) >= journeyStartsOn;
  const { data: checkinDone } = useCheckinDone(session?.user.id, weekInJourney ? week : null);

  return (
    <div className={styles.bento}>
      <div
        className={`${styles.card} ${styles.wide} ${styles.goalCard} ${styles.enter}`}
        style={order(1)}
      >
        <GoalRing
          progress={progress}
          from={before?.progress ?? 0}
          pop={pop}
          reached={reached}
          center={center}
          label={centerLabel}
        />
        <div className={styles.goalText}>
          <p className={styles.goalSentence}>{sentence}</p>
          {reached ? (
            <p className={`${styles.chip} ${styles.chipSuccess}`}>
              <Icon name="trophy" />
              {t('home.goal.reached')}
            </p>
          ) : (
            <p className={styles.chip}>
              <Icon name="lock" />
              {t('home.setup.locked', {
                date: formatDay(station.startsOn, i18n.language, { day: 'numeric', month: 'long' }),
              })}
            </p>
          )}
        </div>
      </div>

      <div className={`${styles.card} ${styles.enter}`} style={order(2)}>
        <p className={`num ${styles.big}`}>{number(shownLeft)}</p>
        <p className={styles.label}>
          <Icon name="calendar" />
          {left === 0 ? t('home.lastDay') : t('home.daysLeft', { count: left })}
        </p>
      </div>

      <div className={`${styles.card} ${styles.enter}`} style={order(3)}>
        <p className={`num ${styles.big}`}>
          <span className={before && before.done < doneNow ? styles.bump : undefined}>
            {number(shownDone)}
          </span>
          {pace ? `/${number(shownPlanned)}` : ''}
        </p>
        <p className={styles.label}>
          <Icon name="check" />
          {t('home.sessions')}
        </p>
      </div>

      <PaceCard
        pace={pace}
        reached={reached}
        minutes={station.minutesPerSession ?? 0}
        t={t}
        style={order(4)}
      />

      <div className={`${styles.card} ${styles.half} ${styles.enter}`} style={order(5)}>
        <div className={styles.row}>
          <p className={styles.cardTitle}>{t('home.hours.title')}</p>
          <p className={`num ${styles.small}`}>
            {number(shownHours, 1)} / {number(planHours, 1)}
          </p>
        </div>
        <div
          className={styles.bar}
          role="progressbar"
          aria-label={t('home.hours.title')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(hoursShare * 100)}
        >
          <i style={{ inlineSize: `${hoursShare * 100}%`, ...order(5) }} />
        </div>
      </div>

      {weekInJourney && checkinDone === false && week && (
        <div
          className={`${styles.card} ${styles.wide} ${styles.row} ${styles.enter}`}
          style={order(6)}
        >
          <div>
            <p className={styles.cardTitle}>{t('home.checkin.title')}</p>
            <p className={styles.muted}>
              {t('home.checkin.until', {
                date: formatDay(addDays(week, 9), i18n.language, { day: 'numeric', month: 'long' }),
              })}
            </p>
          </div>
          <Link to={paths.checkIn} className={styles.secondaryButton}>
            {t('home.checkin.action')}
          </Link>
        </div>
      )}
    </div>
  );
}

type Memory = { progress: number; done: number };

// What home last showed for a station, in this tab only. Storage can be unavailable (a private
// window, blocked site data): then the ring simply fills from empty.
function readMemory(key: string): Memory | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Memory | null;
    return value && typeof value.progress === 'number' && typeof value.done === 'number'
      ? value
      : null;
  } catch {
    return null;
  }
}

function writeMemory(key: string, value: Memory) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to keep: next time the ring fills from empty.
  }
}

function GoalRing({
  progress,
  from,
  pop,
  reached,
  center,
  label,
}: {
  progress: number;
  from: number;
  pop: boolean;
  reached: boolean;
  center: string;
  label: string;
}) {
  const length = 2 * Math.PI * 36;
  // An id usable inside url(#...): letters, digits and dashes only.
  const gradient = `goal-ring-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  return (
    <div
      className={`${styles.ring} ${pop ? styles.pop : ''} ${reached ? styles.ringReached : ''}`}
      style={
        {
          '--ring-length': length.toFixed(1),
          '--ring-from': (length * (1 - from)).toFixed(1),
          ...order(1),
        } as CSSProperties
      }
    >
      <svg viewBox="0 0 88 88" aria-hidden="true">
        {/* A reached goal: the ring in the goal's gradient, purple to sea blue. */}
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--brand)" />
            <stop offset="1" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
        <circle cx="44" cy="44" r="36" className={styles.ringTrack} />
        <circle
          cx="44"
          cy="44"
          r="36"
          className={styles.ringFill}
          style={reached ? { stroke: `url(#${gradient})` } : undefined}
          strokeDasharray={length.toFixed(1)}
          strokeDashoffset={(length * (1 - progress)).toFixed(1)}
          transform="rotate(-90 44 44)"
        />
      </svg>
      <p className={styles.ringCenter}>
        <b className="num">{center}</b>
        <span>{label}</span>
      </p>
    </div>
  );
}

// "Your pace" (rule 6, #68): one wording per tone; on track in the success color; none on the 1st.
function PaceCard({
  pace,
  reached,
  minutes,
  t,
  style,
}: {
  pace: Pace | null;
  reached: boolean;
  minutes: number;
  t: TFunction;
  style: CSSProperties;
}) {
  if (!reached && (!pace || pace.tone == null)) return null;
  const good = reached || pace!.gap === 0;
  const text = reached
    ? t('home.pace.reached')
    : pace!.gap === 0
      ? t('home.pace.onTrack')
      : t(`home.pace.${pace!.tone!}`, { gap: pace!.gap, minutes });

  return (
    <div
      className={`${styles.card} ${styles.half} ${good ? styles.paceGood : styles.paceGap} ${styles.enter}`}
      style={style}
    >
      <p className={styles.paceLabel}>
        <Icon name="clock" />
        {t('home.pace.title')}
      </p>
      <p>{text}</p>
      <div className={styles.row}>
        <Link to={paths.logPractice} className={styles.logButton}>
          {t('home.pace.log')}
        </Link>
        {!good && <span className={styles.gapChip}>{t('home.pace.chip', { gap: pace!.gap })}</span>}
      </div>
    </div>
  );
}

type StripState = 'reached' | 'missed' | 'current' | 'planned' | 'empty';

// The journey's 12 months in a row: reached, not reached, this month, planned, or empty.
function StationStrip({
  months,
  monthStart,
  t,
}: {
  months: JourneyMonth[];
  monthStart: string;
  t: TFunction;
}) {
  const { i18n } = useTranslation();
  if (months.length === 0) return null;

  const stateOf = (m: JourneyMonth): StripState => {
    if (m.result === 'reached') return 'reached';
    if (m.result === 'not_reached') return 'missed';
    if (m.startsOn === monthStart) return m.confirmedAt ? 'current' : 'empty';
    if (m.startsOn < monthStart) return m.confirmedAt ? 'planned' : 'empty';
    return m.skillId ? 'planned' : 'empty';
  };

  return (
    <section
      className={`${styles.card} ${styles.enter}`}
      style={order(7)}
      aria-labelledby="strip-title"
    >
      <h3 id="strip-title" className={styles.cardTitle}>
        {t('home.strip.title')}
      </h3>
      <ol className={styles.stations}>
        {months.map((m) => {
          const state = stateOf(m);
          const name = formatDay(m.startsOn, i18n.language, { month: 'long' });
          return (
            <li
              key={m.monthIndex}
              className={styles.station}
              data-state={state}
              aria-label={t('home.strip.label', {
                month: name,
                state: t(`home.strip.states.${state}`),
              })}
              aria-current={state === 'current' ? 'date' : undefined}
            >
              <span className={styles.dot}>
                {state === 'reached' ? <Icon name="check" /> : m.monthIndex}
              </span>
              <span className={styles.stationMonth} aria-hidden="true">
                {formatDay(m.startsOn, i18n.language, { month: 'short' })}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
