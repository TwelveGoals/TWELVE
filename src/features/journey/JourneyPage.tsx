import { type CSSProperties, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { categoryColors } from '@/features/home/home';
import {
  calendarOf,
  defaultMonth,
  type StationState,
  stationState,
  summaryReady,
} from '@/domain/journey';
import { localDate } from '@/domain/journeyStart';
import { bestValue, type ClockUnit, toClock } from '@/domain/practice';
import { useAppNow } from '@/shared/lib/clock';
import { Icon } from '@/shared/ui/Icon';
import { PageHeader } from '@/shared/ui/PageHeader';
import { CATEGORY_ICONS } from './categoryIcons';
import { challengeIn, goalConditions, goalSentence, localName } from './goalText';
import { summaryPath } from './monthSummary';
import { type Library, useJourneyStatus, useSkillLibrary } from './journeySetup';
import {
  type DayLog,
  type TimelineStation,
  useJourneyTimeline,
  useMonthLogs,
} from './journeyTimeline';
import styles from './JourneyPage.module.css';

// The journey page (#72, decisions of 20.11, Odelya): the 12 stations with their state, the month
// opened (this month first), its calendar of practice days, and the day opened with its sessions
// and private notes (Miri's idea of 19.11: a personal log). A future month without a challenge says
// it is chosen later (choosing the next challenge is sprint 5). Each width has its own layout:
// phone, the stations four in a row and everything below; tablet, the twelve in one row, then the
// month beside its calendar; desktop, a wider page with the stations and the month beside the
// calendar and the day.
export function JourneyPage() {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const { data: status } = useJourneyStatus(session);
  const { data: library } = useSkillLibrary(session?.user.id);
  const { data: timeline } = useJourneyTimeline(session);
  const appNow = useAppNow();
  const [chosen, setChosen] = useState<number | null>(null);

  const title = <PageHeader title={t('nav.journey')} />;
  if (!status || !library || timeline === undefined) return title;

  if (timeline === null || timeline.length === 0) {
    return (
      <>
        {title}
        <div className={styles.card}>
          <p>{t('journey.page.noJourney')}</p>
          <Link to={paths.journeySetup} className={styles.link}>
            {t('journey.page.setUp')}
          </Link>
        </div>
      </>
    );
  }

  const today = localDate(appNow(), status.timeZone);
  const monthStart = `${today.slice(0, 8)}01`;
  // Without a default month (the clock outside the journey), the first station.
  const station =
    timeline.find((s) => s.monthIndex === (chosen ?? defaultMonth(timeline, monthStart))) ??
    timeline[0]!;
  const opened = station.monthIndex;
  const states = new Map(timeline.map((s) => [s.monthIndex, stationState(s, monthStart)]));
  const past = timeline.filter((s) => s.startsOn < monthStart).length;
  const reached = timeline.filter((s) => s.result === 'reached').length;
  const language = i18n.language;

  return (
    <>
      {title}
      <div
        className={styles.page}
        data-layout="wide"
        style={categoryColors(library, station.skillId)}
      >
        <p className={styles.summary} style={{ gridArea: 'summary' }}>
          {t('journey.page.months', { count: past })} ·{' '}
          {t('journey.page.reached', { count: reached })}
        </p>

        <section
          className={`${styles.card} ${styles.stationsCard}`}
          style={{ gridArea: 'stations' }}
          aria-label={t('journey.page.stations')}
        >
          <ol className={styles.stations}>
            {timeline.map((s) => {
              const state = states.get(s.monthIndex)!;
              const skill = library.skills.find((k) => k.id === s.skillId);
              const name = monthName(s.startsOn, language, 'long');
              return (
                <li key={s.monthIndex}>
                  <button
                    type="button"
                    className={styles.station}
                    data-state={state}
                    aria-pressed={s.monthIndex === opened}
                    aria-label={t('journey.page.stationLabel', {
                      month: name,
                      state: t(`journey.page.states.${state}`),
                    })}
                    onClick={() => setChosen(s.monthIndex)}
                  >
                    <span className={styles.dot} aria-hidden="true">
                      {state === 'reached' ? <Icon name="check" /> : s.monthIndex}
                    </span>
                    <span className={styles.stationMonth} aria-hidden="true">
                      {monthName(s.startsOn, language, 'short')}
                    </span>
                    <span className={styles.stationSkill} aria-hidden="true">
                      {skill ? localName(skill, language === 'he' ? 'he' : 'en') : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        <MonthPanel
          key={station.id}
          station={station}
          state={states.get(opened)!}
          library={library}
          today={today}
        />
      </div>
    </>
  );
}

function monthName(day: string, language: string, month: 'long' | 'short') {
  return new Intl.DateTimeFormat(language, { month, timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

// The first day of the month after today's ("2026-12-14" → "2027-01-01").
function nextMonthOf(today: string) {
  const [year, month] = today.split('-').map(Number) as [number, number];
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
}

function formatDay(day: string, language: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

const CLOCK_UNITS = new Set(['seconds', 'minutes', 'hours']);

// The month opened: its challenge, state and numbers; its calendar; the day opened.
function MonthPanel({
  station,
  state,
  library,
  today,
}: {
  station: TimelineStation;
  state: StationState;
  library: Library;
  today: string;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const started = station.startsOn <= today;
  const { data: logs = [] } = useMonthLogs(station.confirmedAt && started ? station.id : undefined);
  const inMonth = today.slice(0, 7) === station.startsOn.slice(0, 7);
  const lastLogged = logs.at(-1)?.practicedOn ?? null;
  const [day, setDay] = useState<string | null>(null);
  const openDay = day ?? (inMonth ? today : lastLogged);

  const skill = library.skills.find((s) => s.id === station.skillId);
  const category = library.categories.find((c) => c.id === skill?.category_id);
  const unit = library.units.find((u) => u.id === station.unitId);
  const lower = unit?.lower_is_harder ?? false;
  const clockUnit =
    (station.metricType === 'time' || station.metricType === 'duration') &&
    CLOCK_UNITS.has(unit?.code ?? '')
      ? (unit!.code as ClockUnit)
      : null;
  const show = (value: number) => {
    if (clockUnit) {
      const [major, minor] = toClock(value, clockUnit);
      return `${major}:${String(minor).padStart(2, '0')}`;
    }
    const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(value);
    return unit ? `${number} ${localName(unit, language)}` : number;
  };
  const best = bestValue(
    logs.map((log) => log.value),
    lower,
  );
  // The challenge in the app's language, as on home (Miri, 19.11).
  const challenge = challengeIn(station.challenge, skill, language).title;
  const month = formatDay(station.startsOn, i18n.language, { month: 'long', year: 'numeric' });
  const monthOnly = formatDay(station.startsOn, i18n.language, { month: 'long' });

  let note: string;
  if (state === 'notChosen') note = t('journey.page.notes.notChosen');
  else if (state === 'empty') note = t('home.setup.empty', { month: monthOnly });
  else if (state === 'planned')
    note = t('journey.page.notes.planned', {
      date: formatDay(station.startsOn, i18n.language, { day: 'numeric', month: 'long' }),
    });
  else if (state === 'open') note = t('journey.page.notes.open');
  else if (state === 'reached') note = t('journey.page.notes.reached');
  else if (state === 'missed') note = t('journey.page.notes.missed');
  else note = t('journey.page.notes.current');

  const { blanks, days } = calendarOf(station.startsOn);
  const byDay = new Map<string, DayLog[]>();
  for (const log of logs) byDay.set(log.practicedOn, [...(byDay.get(log.practicedOn) ?? []), log]);
  // Sunday to Saturday, in the reader's language (1 November 2026 is a Sunday).
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    formatDay(`2026-11-0${i + 1}`, i18n.language, { weekday: 'narrow' }),
  );
  const dayLogs = openDay ? (byDay.get(openDay) ?? []) : [];
  const canOpen = (d: string) => started && d <= today && Boolean(station.confirmedAt);

  return (
    <>
      <section
        className={`${styles.card} ${styles.detail}`}
        style={{ gridArea: 'detail' } as CSSProperties}
        aria-labelledby="month-title"
      >
        <div className={styles.detailHead}>
          <span className={styles.icon} data-empty={!skill} aria-hidden="true">
            <Icon name={skill ? (CATEGORY_ICONS[category?.code ?? ''] ?? 'sparkle') : 'calendar'} />
          </span>
          <div>
            <p className={styles.kicker}>
              {t('journey.page.monthOf', { index: station.monthIndex, month })}
            </p>
            <h2 id="month-title" className={styles.title}>
              {skill ? localName(skill, language) : t('journey.page.states.notChosen')}
            </h2>
          </div>
        </div>
        <p className={styles.chip} data-state={state}>
          {t(`journey.page.states.${state}`)}
        </p>
        {station.metricType && (
          <p className={styles.goal}>
            {goalSentence(challenge, station, library.units, t, language)}
          </p>
        )}
        <p className={styles.note}>{note}</p>
        {/* The next month's challenge is chosen here or from home (#94): only the next month. */}
        {station.startsOn === nextMonthOf(today) && (
          <Link to={paths.journeySetup} className={styles.setNext}>
            {station.confirmedAt ? t('home.nextMonth.change') : t('home.nextMonth.cta')}
          </Link>
        )}
        {/* A month that ended with its result has a summary of its own (#120). */}
        {summaryReady(station, today) && (
          <Link to={summaryPath(station.monthIndex)} className={styles.setNext}>
            {t('summary.open')}
          </Link>
        )}
        {logs.length > 0 && (
          <dl className={styles.stats}>
            <div>
              <dt>{t('journey.page.sessions')}</dt>
              <dd className="num">{logs.length}</dd>
            </div>
            {best != null && (
              <div>
                <dt>{t('journey.page.best')}</dt>
                <dd className="num">{show(best)}</dd>
              </div>
            )}
          </dl>
        )}
      </section>

      <section
        className={`${styles.card} ${styles.calendarCard}`}
        style={{ gridArea: 'calendar' }}
        aria-labelledby="calendar-title"
      >
        <h3 id="calendar-title" className={styles.cardTitle}>
          {t('journey.page.calendar', { month })}
        </h3>
        <div className={styles.calendar}>
          {weekdays.map((w, i) => (
            <span key={`w${i}`} className={styles.weekday} aria-hidden="true">
              {w}
            </span>
          ))}
          {Array.from({ length: blanks }, (_, i) => (
            <span key={`b${i}`} aria-hidden="true" />
          ))}
          {days.map((d) => {
            const count = byDay.get(d)?.length ?? 0;
            const kind =
              d === today ? 'today' : d > today || !started ? 'future' : count ? 'done' : 'none';
            const label = `${formatDay(d, i18n.language, { day: 'numeric', month: 'long' })}: ${
              count ? t('journey.page.daySessions', { count }) : t('journey.page.noSession')
            }`;
            const number = Number(d.slice(8, 10));
            return canOpen(d) ? (
              <button
                key={d}
                type="button"
                className={styles.day}
                data-kind={kind}
                data-done={count > 0}
                aria-pressed={d === openDay}
                aria-label={label}
                onClick={() => setDay(d)}
              >
                {number}
              </button>
            ) : (
              <span key={d} className={styles.day} data-kind={kind} aria-label={label}>
                {number}
              </span>
            );
          })}
        </div>
        <div className={styles.legend} aria-hidden="true">
          <span>
            <b data-key="done" />
            {t('journey.page.legend.done')}
          </span>
          <span>
            <b data-key="none" />
            {t('journey.page.legend.none')}
          </span>
          <span>
            <b data-key="today" />
            {t('journey.page.legend.today')}
          </span>
        </div>
      </section>

      {openDay && canOpen(openDay) && (
        <section
          className={`${styles.card} ${styles.dayCard}`}
          style={{ gridArea: 'day' }}
          aria-labelledby="day-title"
        >
          <h3 id="day-title" className={styles.cardTitle}>
            {formatDay(openDay, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
          </h3>
          {dayLogs.length === 0 ? (
            <p className={styles.muted}>{t('journey.page.noSessionDay')}</p>
          ) : (
            <ul className={styles.sessions}>
              {dayLogs.map((log) => (
                <li key={log.id} className={styles.session}>
                  <p className={styles.sessionHead}>
                    <span className="num">{t('journey.page.minutes', { count: log.minutes })}</span>
                    {log.value != null && (
                      <span>
                        {t('journey.page.result')} <b className="num">{show(log.value)}</b>
                      </span>
                    )}
                    {log.done && <span>{t('journey.page.done')}</span>}
                  </p>
                  {log.conditionsMet.length > 0 && (
                    <p className={styles.conditions}>
                      {goalConditions({ ...station, conditions: log.conditionsMet }, t).map((c) => (
                        <span key={c}>
                          <Icon name="check" />
                          {c}
                        </span>
                      ))}
                    </p>
                  )}
                  {log.note && (
                    <blockquote className={styles.noteText}>
                      <span className={styles.private}>
                        <Icon name="lock" />
                        {t('journey.page.privateNote')}
                      </span>
                      {/* The note keeps the direction of the language it was written in. */}
                      <span dir="auto">{log.note}</span>
                    </blockquote>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
