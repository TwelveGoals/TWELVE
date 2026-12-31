import { type CSSProperties, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type { TFunction } from 'i18next';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { challengeIn, goalSentence, localName } from '@/features/journey/goalText';
import { summaryPath } from '@/features/journey/monthSummary';
import {
  type Library,
  type SetupJourney,
  useJourneyStatus,
  useSkillLibrary,
  useSetupJourney,
} from '@/features/journey/journeySetup';
import {
  type JourneyMonth,
  type PracticeStation,
  type PracticeStatus,
  usePracticeStatus,
} from '@/features/practice/practice';
import { inSummaryWeek, summaryReady } from '@/domain/journey';
import { daysUntil, localDate, nextJourneyStart } from '@/domain/journeyStart';
import {
  addDays,
  bestValue,
  type ClockUnit,
  openCheckinWeek,
  plannedHours,
  toClock,
} from '@/domain/practice';
import { useAppNow } from '@/shared/lib/clock';
import { COUNT_MS, STAGGER_MS, useCountUp } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/Icon';
import { PageHeader } from '@/shared/ui/PageHeader';
import { categoryColors, type Pace, useCheckinDone, usePace } from './home';
import { MonthView, Particles } from './MonthView';
import styles from './HomePage.module.css';

// Home (#70, decisions of 18.11, Odelya). Before the journey starts: the setup card of #64 and #66.
// From the 1st, the current month as in Miri's demo 5 (MonthView.tsx), then "your pace" with one
// wording per tone (rule 6), practice hours, the weekly check-in while it is open (Thursday to
// Saturday) and the 12 stations strip. On the 1st, a line while last month can still be logged; an
// empty month said plainly. Each width has its own layout (Miri, 18.11).
// Motion (ideas 1 and 4 of 18.11): the parts come in one after another; this month's station
// pulses on the strip; the pace card shimmers sea blue on track and warms in gold with a gap.
// Nothing moves for those who asked for less motion.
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
  return challengeIn(station.challenge, skill, language).title;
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

// The place of an element in the entering order (--i, used by .enter).
const order = (i: number) => ({ '--i': i }) as CSSProperties;

// From the 1st: the month as in Miri's demo 5 (MonthView), then the pace, hours, check-in and the
// 12 months. Three layouts (Miri, 18.11: each width its own):
// - phone: one column;
// - tablet (640): the ring beside the record, timer and button; the cards below, two by two;
// - desktop (1024, a wider page): the month in two columns, and a side column with the cards.
function MonthHome({ today, library }: { today: string; library: Library | undefined }) {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const monthStart = `${today.slice(0, 8)}01`;
  const { data: status } = usePracticeStatus(session, monthStart);
  const current = status?.current ?? null;
  const confirmed = current?.confirmedAt ? current : null;
  const { data: pace } = usePace(confirmed?.id);
  // The next month's challenge (#94): from 7 days before this month ends.
  const appNow = useAppNow();
  const { data: setup } = useSetupJourney(session, appNow);

  // A session just logged (the log screen sends { logged }): the month celebrates it once.
  const location = useLocation();
  const navigate = useNavigate();
  const [logged] = useState(() => Boolean((location.state as { logged?: string } | null)?.logged));
  useEffect(() => {
    if (logged) void navigate(location.pathname, { replace: true, state: null });
  }, [logged, navigate, location.pathname]);

  if (!status || !library) return null;

  const month = formatDay(monthStart, i18n.language, { month: 'long' });
  const previous = status.previous;
  const previousOpen =
    today === monthStart && Boolean(previous?.confirmedAt) && previous?.result == null;

  return (
    <div
      className={styles.layout}
      data-motion="own"
      data-layout="wide"
      style={confirmed ? categoryColors(library, confirmed.skillId) : undefined}
    >
      {confirmed && <Particles />}
      {previousOpen && previous && confirmed && (
        <p
          className={`${styles.previous} ${styles.enter}`}
          style={{ ...order(0), gridArea: 'note' }}
        >
          <Icon name="clock" />
          {t('home.previous', {
            month: formatDay(previous.startsOn, i18n.language, { month: 'long' }),
          })}
        </p>
      )}

      {/* Last month's summary (#120), for the first week of this month. */}
      {!previousOpen && previous && inSummaryWeek(today) && summaryReady(previous, today) && (
        <SummaryNote station={previous} />
      )}

      {!previousOpen && setup?.journey && setup.journey.monthIndex > 1 && (
        <NextMonthNote
          startsOn={setup.journey.startsOn}
          ready={Boolean(setup.journey.station.confirmedAt)}
          days={daysUntil(setup.journey.startsOn, appNow(), setup.timeZone)}
        />
      )}

      {confirmed ? (
        <MonthView
          station={confirmed}
          today={today}
          library={library}
          logged={logged}
          order={order}
          areas={{ head: 'head', month: 'month', side: 'side' }}
        />
      ) : (
        <div
          className={`${styles.empty} ${styles.enter}`}
          style={{ ...order(1), gridArea: 'month' }}
        >
          <p>{t('home.setup.empty', { month })}</p>
          <p className={styles.emptyNote}>{t('home.emptyNote')}</p>
        </div>
      )}

      {!confirmed && previous?.confirmedAt && (
        <LastMonthCard station={previous} today={today} library={library} />
      )}

      <div className={styles.aside} style={{ gridArea: 'aside' }}>
        {confirmed && (
          <MonthCards station={confirmed} today={today} pace={pace ?? null} status={status} />
        )}
        <StationStrip months={status.months} monthStart={monthStart} t={t} />
      </div>
    </div>
  );
}

// The next month, in the top line, for its last 7 days before it starts (#94, decision of 6.12):
// choose its challenge, or change the one that is ready.
function NextMonthNote({
  startsOn,
  ready,
  days,
}: {
  startsOn: string;
  ready: boolean;
  days: number;
}) {
  const { t, i18n } = useTranslation();
  if (days < 1 || days > 7) return null;
  const month = formatDay(startsOn, i18n.language, { month: 'long' });
  return (
    <p
      className={`${styles.previous} ${styles.nextMonth} ${styles.enter}`}
      style={{ ...order(0), gridArea: 'note' }}
      data-ready={ready || undefined}
    >
      <Icon name="calendar" />
      <span>
        {ready
          ? t('home.nextMonth.ready', { month })
          : t('home.nextMonth.choose', { month, count: days })}
      </span>
      <Link to={paths.journeySetup} className={styles.nextMonthLink}>
        {ready ? t('home.nextMonth.change') : t('home.nextMonth.cta')}
      </Link>
    </p>
  );
}

// Last month's summary is ready (#120, decision of 15.12), in the top line for this month's first
// week; then it stays on the journey page.
function SummaryNote({ station }: { station: PracticeStation }) {
  const { t, i18n } = useTranslation();
  const month = formatDay(station.startsOn, i18n.language, { month: 'long' });
  return (
    <p
      className={`${styles.previous} ${styles.nextMonth} ${styles.enter}`}
      style={{ ...order(0), gridArea: 'note' }}
      data-ready
    >
      <Icon name="trophy" />
      <span>{t('home.summary.ready', { month })}</span>
      <Link to={summaryPath(station.monthIndex)} className={styles.nextMonthLink}>
        {t('home.summary.cta')}
      </Link>
    </p>
  );
}

const CLOCK_UNITS = new Set(['seconds', 'minutes', 'hours']);

// In an empty month, last month (decision of 20.11, Odelya): on the 1st, while its sessions can still
// be logged, where it stands and a way to log one; then its result, for the rest of the month.
function LastMonthCard({
  station,
  today,
  library,
}: {
  station: PracticeStation;
  today: string;
  library: Library;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const month = formatDay(station.startsOn, i18n.language, { month: 'long' });
  const skill = library.skills.find((s) => s.id === station.skillId);
  const unit = library.units.find((u) => u.id === station.unitId);
  const lower = unit?.lower_is_harder ?? false;
  const best = bestValue(
    station.logs.map((log) => log.value),
    lower,
  );
  const show = (value: number) => {
    if (unit && CLOCK_UNITS.has(unit.code)) {
      const [major, minor] = toClock(value, unit.code as ClockUnit);
      return `${major}:${String(minor).padStart(2, '0')}`;
    }
    return new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(value);
  };
  // The window closes at the end of the 1st; until then the month can still be logged.
  const open = station.result == null && today === `${today.slice(0, 8)}01`;
  const state = station.result === 'reached' ? 'reached' : station.result ? 'missed' : 'open';

  return (
    <section
      className={`${styles.card} ${styles.lastMonth} ${styles.enter}`}
      // In the record's place: an empty month has no record of its own.
      style={{ ...order(2), gridArea: 'record', ...categoryColors(library, station.skillId) }}
      aria-labelledby="last-month-title"
    >
      <p className={styles.muted}>{t('home.lastMonth.kicker', { month })}</p>
      <h2 id="last-month-title" className={styles.cardTitle}>
        {skill ? localName(skill, language) : month}
      </h2>
      <p className={styles.lastGoal}>
        {goalSentence(challengeOf(station, library, language), station, library.units, t, language)}
      </p>
      <p className={styles.lastState} data-state={state}>
        {t(`home.lastMonth.states.${state}`)}
      </p>
      <dl className={styles.lastStats}>
        <div>
          <dt>{t('home.lastMonth.sessions')}</dt>
          <dd className="num">{station.logs.length}</dd>
        </div>
        {best != null && (
          <div>
            <dt>{t('home.lastMonth.best')}</dt>
            <dd className="num">{show(best)}</dd>
          </div>
        )}
      </dl>
      <p>{t(`home.lastMonth.notes.${open ? 'open' : state}`, { month })}</p>
      {open && (
        <Link to={paths.logPractice} className={styles.secondaryButton}>
          {t('home.lastMonth.log', { month })}
        </Link>
      )}
      {summaryReady(station, today) && (
        <Link to={summaryPath(station.monthIndex)} className={styles.secondaryButton}>
          {t('home.summary.cta')}
        </Link>
      )}
    </section>
  );
}

// Under the month: the pace (rule 6), the practice hours and the week's check-in while it is open.
function MonthCards({
  station,
  today,
  pace,
  status,
}: {
  station: PracticeStation;
  today: string;
  pace: Pace | null;
  status: PracticeStatus;
}) {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const reached = station.result === 'reached';
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(value);
  const loggedMinutes = station.logs.reduce((sum, log) => sum + log.minutes, 0);
  const planHours = plannedHours(
    station.startsOn,
    station.sessionsPerWeek ?? 0,
    station.minutesPerSession ?? 0,
  );
  const hoursShare = planHours ? Math.min(1, loggedMinutes / 60 / planHours) : 0;
  const shownHours =
    Math.round(useCountUp(loggedMinutes / 60, 6 * STAGGER_MS + COUNT_MS / 3) * 10) / 10;

  const week = openCheckinWeek(today);
  const weekInJourney =
    week != null && status.journeyStartsOn != null && addDays(week, 6) >= status.journeyStartsOn;
  const { data: checkinDone } = useCheckinDone(session?.user.id, weekInJourney ? week : null);

  return (
    <>
      <PaceCard
        pace={pace}
        reached={reached}
        minutes={station.minutesPerSession ?? 0}
        t={t}
        style={order(5)}
      />

      <div data-slot="hours" className={`${styles.card} ${styles.enter}`} style={order(6)}>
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
          <i style={{ inlineSize: `${hoursShare * 100}%`, ...order(6) }} />
        </div>
      </div>

      {weekInJourney && checkinDone !== undefined && week && (
        <div
          data-slot="checkin"
          className={`${styles.card} ${styles.wide} ${styles.row} ${styles.enter}`}
          style={order(7)}
        >
          <span className={styles.checkinIcon} aria-hidden="true">
            <Icon name="calendarCheck" />
          </span>
          <div className={styles.checkinText}>
            <p className={styles.cardTitle}>
              {t('home.checkin.title')}
              {checkinDone && (
                <span className={styles.doneChip}>
                  <Icon name="check" />
                  {t('home.checkin.done')}
                </span>
              )}
            </p>
            <p className={styles.muted}>
              {t(checkinDone ? 'home.checkin.editUntil' : 'home.checkin.until', {
                date: formatDay(addDays(week, 6), i18n.language, { day: 'numeric', month: 'long' }),
              })}
            </p>
          </div>
          <Link to={paths.checkIn} className={styles.secondaryButton}>
            {checkinDone ? t('home.checkin.edit') : t('home.checkin.action')}
          </Link>
        </div>
      )}
    </>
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

  if (reached)
    return (
      <div
        data-slot="pace"
        className={`${styles.card} ${styles.paceReached} ${styles.enter}`}
        style={style}
      >
        <span className={styles.trophy} aria-hidden="true">
          <Icon name="trophy" />
        </span>
        <div>
          <p className={styles.reachedTitle}>{t('home.pace.reachedTitle')}</p>
          <p className={styles.reachedText}>{t('home.pace.reached')}</p>
        </div>
      </div>
    );

  return (
    <div
      data-slot="pace"
      className={`${styles.card} ${good ? styles.paceGood : styles.paceGap} ${styles.enter}`}
      style={style}
    >
      <p className={styles.paceLabel}>
        <Icon name="clock" />
        {t('home.pace.title')}
      </p>
      <p>{text}</p>
      {!good && <span className={styles.gapChip}>{t('home.pace.chip', { gap: pace!.gap })}</span>}
    </div>
  );
}

type StripState = 'reached' | 'missed' | 'current' | 'open' | 'planned' | 'empty';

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
    if (m.startsOn < monthStart) return m.confirmedAt ? 'open' : 'empty';
    return m.skillId ? 'planned' : 'empty';
  };

  return (
    <section
      data-slot="strip"
      className={`${styles.card} ${styles.strip} ${styles.enter}`}
      style={order(8)}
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
