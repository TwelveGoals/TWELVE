import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { FEELINGS, splitNotes } from '@/features/checkin/checkin';
import { WEATHER } from '@/features/checkin/weather';
import { categoryColors } from '@/features/home/home';
import { summaryReady } from '@/domain/journey';
import { localDate } from '@/domain/journeyStart';
import { bestPoint, pathProgress, summaryPath } from '@/domain/monthSummary';
import { addDays, type ClockUnit, daysInMonth, plannedHours, toClock } from '@/domain/practice';
import { useAppNow } from '@/shared/lib/clock';
import { STAGGER_MS, useCountUp } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/Icon';
import { PageHeader } from '@/shared/ui/PageHeader';
import { CATEGORY_ICONS } from './categoryIcons';
import { challengeIn, goalSentence, localName } from './goalText';
import { useJourneyStatus, useSkillLibrary } from './journeySetup';
import { type TimelineStation, useJourneyTimeline, useMonthLogs } from './journeyTimeline';
import { useMonthCheckins } from './monthSummary';
import styles from './MonthSummary.module.css';
import { StationsRing } from './StationsRing';
import { SummaryChart } from './SummaryChart';

// The month summary (#120, decisions of 15.12, Odelya): ready once the month has ended and its
// result is set (on the 1st when reached, on the 2nd when not). Redesigned as option D of Miri's
// demo (#136, decided 15.12 by Miri and Odelya; details 18.12, Odelya):
// - The moment: the 12 stations with an arc that fills as far as the month got, "Achieved!" and
//   the goal against the result. A month not reached has the same shape, in amber (never red).
// - The road to the goal: a chart of the month's results (see SummaryChart).
// - Sessions, practice hours and practice days, each with a bar against the plan.
// - The month's weather: each week's check-in, and what helped and got in the way in her own
//   words (only she sees them).
// Phone: one column in that order. Desktop: the moment and the numbers beside the chart, then the
// weather across, then the way on. Every card is the height of its own content.
export function MonthSummaryPage() {
  const { t } = useTranslation();
  const { index } = useParams();
  const { data: session } = useSession();
  const { data: status } = useJourneyStatus(session);
  const { data: library } = useSkillLibrary(session?.user.id);
  const { data: timeline } = useJourneyTimeline(session);
  const appNow = useAppNow();

  const title = <PageHeader title={t('summary.title')} />;
  if (!status || !library || timeline === undefined) return title;

  const today = localDate(appNow(), status.timeZone);
  const station = timeline?.find((s) => String(s.monthIndex) === index);

  if (!station || !summaryReady(station, today)) {
    return (
      <>
        {title}
        <div className={`${styles.card} ${styles.notReady}`}>
          <p>{t('summary.notReady')}</p>
          <Link to={paths.journey} className={styles.secondary}>
            {t('summary.toJourney')}
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      {title}
      <Summary station={station} stations={timeline!} today={today} />
    </>
  );
}

const CLOCK_UNITS = new Set(['seconds', 'minutes', 'hours']);

function formatDay(day: string, language: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

function Summary({
  station,
  stations,
  today,
}: {
  station: TimelineStation;
  stations: TimelineStation[];
  today: string;
}) {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const { data: library } = useSkillLibrary(session?.user.id);
  const { data: logs } = useMonthLogs(station.id);
  const { data: checkins } = useMonthCheckins(session?.user.id, station.startsOn);
  if (!library || !logs || !checkins) return null;

  const language = i18n.language === 'he' ? 'he' : 'en';
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(value);
  const skill = library.skills.find((s) => s.id === station.skillId);
  const category = library.categories.find((c) => c.id === skill?.category_id);
  const unit = library.units.find((u) => u.id === station.unitId);
  const lower = unit?.lower_is_harder ?? false;
  const reached = station.result === 'reached';
  const month = formatDay(station.startsOn, i18n.language, { month: 'long', year: 'numeric' });
  const dayMonth = (day: string) =>
    formatDay(day, i18n.language, { day: 'numeric', month: 'long' });

  const show = (value: number) => {
    if (unit && CLOCK_UNITS.has(unit.code)) {
      const [major, minor] = toClock(value, unit.code as ClockUnit);
      return `${major}:${String(minor).padStart(2, '0')}`;
    }
    return unit ? `${number(value, 2)} ${localName(unit, language)}` : number(value, 2);
  };

  const path = summaryPath({
    goal: station,
    startsOn: station.startsOn,
    lowerIsHarder: lower,
    unitCode: unit?.code ?? null,
    logs,
  });
  const best = path.kind === 'line' ? bestPoint(path.points, path.lowerIsHarder) : null;
  const reachedDay = reached ? path.reachedDay : null;

  // The moment: what the month came to, in one line under "Achieved!" or "Not this time".
  const numbers =
    path.kind === 'days'
      ? reachedDay
        ? t('summary.hero.doneOn', { date: dayMonth(reachedDay) })
        : null
      : t(best ? 'summary.hero.numbers' : 'summary.hero.target', {
          target: show(path.target),
          best: best ? show(best.value) : '',
        });

  // The road to the goal, in words: its headline, and the whole chart for screen readers.
  const headline =
    path.kind === 'days'
      ? t('summary.path.days', { count: path.days.filter((d) => d.practised).length })
      : station.metricType === 'streak'
        ? t('summary.path.streak', { count: number(best?.value ?? 0), target: show(path.target) })
        : path.points.length === 0
          ? t('summary.path.none')
          : path.points.length === 1
            ? t('summary.path.one', { value: show(path.points[0]!.value) })
            : t('summary.path.fromTo', {
                from: show(path.points[0]!.value),
                to: show(best!.value),
              });
  const result = reachedDay
    ? t('summary.reachedOn', { date: dayMonth(reachedDay) })
    : reached
      ? t('summary.reachedLine')
      : t('summary.missedLine');
  const goalLabel =
    path.kind === 'line' ? t('summary.path.goal', { target: show(path.target) }) : '';
  const showChart = path.kind === 'days' || path.points.length > 0;

  const days = daysInMonth(station.startsOn);
  const plan = Math.floor(((station.sessionsPerWeek ?? 0) * days) / 7);
  const minutes = logs.reduce((sum, log) => sum + log.minutes, 0);
  const hoursPlanned = plannedHours(
    station.startsOn,
    station.sessionsPerWeek ?? 0,
    station.minutesPerSession ?? 0,
  );
  const daysPractised = new Set(logs.map((log) => log.practicedOn)).size;
  const challenge = challengeIn(station.challenge, skill, language).title;
  const next = stations.find((s) => s.monthIndex === station.monthIndex + 1);
  const range = (from: string) =>
    t('checkin.range', {
      from: formatDay(from, i18n.language, { day: 'numeric', month: 'short' }),
      to: formatDay(addDays(from, 6), i18n.language, { day: 'numeric', month: 'short' }),
    });
  const withNotes = checkins
    .map((week) => ({
      week,
      helped: splitNotes(week.helped),
      hindered: splitNotes(week.hindered),
    }))
    .filter((w) => w.helped.length > 0 || w.hindered.length > 0);
  const notesOf = (helped: string[], hindered: string[]) => (
    <>
      {helped.length > 0 && (
        <p className={styles.notes}>
          <span className={styles.notesLabel}>{t('summary.helped')}</span>
          {helped.join(' · ')}
        </p>
      )}
      {hindered.length > 0 && (
        <p className={styles.notes}>
          <span className={styles.notesLabel}>{t('summary.hindered')}</span>
          {hindered.join(' · ')}
        </p>
      )}
    </>
  );

  return (
    <div
      className={styles.page}
      style={categoryColors(library, station.skillId)}
      data-layout="wide"
    >
      <div className={styles.main} style={{ gridArea: 'main' }}>
        <section
          className={`${styles.card} ${styles.hero}`}
          data-state={reached ? 'reached' : 'missed'}
          aria-labelledby="summary-title"
        >
          <StationsRing
            stations={stations}
            lit={station.monthIndex}
            monthStart={`${today.slice(0, 8)}01`}
            progress={reached ? 1 : pathProgress(path)}
            tone={reached ? 'reached' : 'missed'}
          >
            <Icon
              name={reached ? 'check' : ((category && CATEGORY_ICONS[category.code]) ?? 'sparkle')}
            />
          </StationsRing>
          <div className={styles.heroText}>
            <p className={styles.kicker}>
              {t('summary.kicker', { index: station.monthIndex, month })}
            </p>
            <p className={styles.verdict}>{t(`summary.hero.${reached ? 'reached' : 'missed'}`)}</p>
            <h2 id="summary-title" className={styles.title}>
              {skill ? localName(skill, language) : month}
            </h2>
            <p className={styles.goal}>
              {goalSentence(challenge, station, library.units, t, language)}
            </p>
            {numbers && <p className={`num ${styles.numbers}`}>{numbers}</p>}
          </div>
        </section>

        <dl className={styles.stats}>
          <Stat
            index={0}
            label={t('summary.sessions')}
            value={logs.length}
            format={(v) => number(v)}
            of={plan > 0 ? t('summary.sessionsOf', { plan }) : null}
            share={plan > 0 ? logs.length / plan : null}
          />
          <Stat
            index={1}
            label={t('summary.hours')}
            value={minutes / 60}
            format={(v) => number(v, 1)}
            of={hoursPlanned > 0 ? t('summary.hoursOf', { plan: number(hoursPlanned, 1) }) : null}
            share={hoursPlanned > 0 ? minutes / 60 / hoursPlanned : null}
          />
          <Stat
            index={2}
            label={t('summary.days')}
            value={daysPractised}
            format={(v) => number(v)}
            of={t('summary.daysOf', { total: days })}
            share={daysPractised / days}
          />
        </dl>
      </div>

      <section
        className={`${styles.card} ${styles.path}`}
        style={{ gridArea: 'path' }}
        aria-labelledby="path-title"
      >
        <div className={styles.pathHead}>
          <h2 id="path-title" className={styles.cardTitle}>
            {t('summary.path.title')}
          </h2>
          <p className={styles.headline}>{headline}</p>
          <p className={styles.muted}>{result}</p>
        </div>
        {showChart && (
          <SummaryChart
            path={path}
            startsOn={station.startsOn}
            rtl={i18n.dir(i18n.language) === 'rtl'}
            label={[headline, goalLabel, result].filter(Boolean).join(' ')}
            goalLabel={goalLabel}
            edges={[dayMonth(station.startsOn), dayMonth(addDays(station.startsOn, days - 1))]}
          />
        )}
      </section>

      <section
        className={styles.card}
        style={{ gridArea: 'weather' }}
        aria-labelledby="weather-title"
      >
        <h2 id="weather-title" className={styles.cardTitle}>
          {t('summary.weatherTitle')}
        </h2>
        {checkins.length === 0 ? (
          <p className={styles.muted}>{t('summary.noCheckins')}</p>
        ) : (
          <>
            <ol className={styles.weekList} style={{ '--weeks': checkins.length } as CSSProperties}>
              {checkins.map((week) => {
                const feeling = FEELINGS[week.feeling - 1] ?? 'okay';
                return (
                  <li key={week.weekStartsOn} className={styles.week}>
                    <span className={styles.sky} data-feeling={feeling} aria-hidden="true">
                      <svg viewBox="0 0 24 24" focusable="false">
                        {WEATHER[week.feeling - 1]}
                      </svg>
                    </span>
                    <b className={styles.feeling}>{t(`checkin.feel.${feeling}`)}</b>
                    <span className={`${styles.range} ${styles.rangeLong}`}>
                      {range(week.weekStartsOn)}
                    </span>
                    <span className={`${styles.range} ${styles.rangeShort}`} aria-hidden="true">
                      {formatDay(week.weekStartsOn, i18n.language, {
                        day: 'numeric',
                        month: 'numeric',
                      })}
                    </span>
                    <div className={styles.weekNotes}>
                      {notesOf(splitNotes(week.helped), splitNotes(week.hindered))}
                    </div>
                  </li>
                );
              })}
            </ol>
            {withNotes.length > 0 && (
              <ul className={styles.noteList}>
                {withNotes.map(({ week, helped, hindered }) => (
                  <li key={week.weekStartsOn} className={styles.noteItem}>
                    <span className={styles.range}>{range(week.weekStartsOn)}</span>
                    {notesOf(helped, hindered)}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section className={styles.card} style={{ gridArea: 'end' }}>
        <p className={styles.closing}>{t(`summary.closing.${reached ? 'reached' : 'missed'}`)}</p>
        <div className={styles.actions}>
          {next && next.startsOn <= today ? (
            <Link to={paths.home} className={styles.primary}>
              {t('summary.toMonth', {
                month: formatDay(next.startsOn, i18n.language, { month: 'long' }),
              })}
            </Link>
          ) : null}
          <Link to={paths.journey} className={styles.secondary}>
            {t('summary.toJourney')}
          </Link>
        </div>
      </section>
    </div>
  );
}

// One of the month's numbers: it counts up, with a bar that fills against the plan.
function Stat({
  index,
  label,
  value,
  format,
  of,
  share,
}: {
  index: number;
  label: string;
  value: number;
  format: (value: number) => string;
  of: string | null;
  share: number | null;
}) {
  const shown = useCountUp(value, index * STAGGER_MS);
  return (
    <div className={styles.stat}>
      <dt>{label}</dt>
      <dd>
        <span className={`num ${styles.big}`}>{format(shown)}</span>
        {of && <span className={styles.of}>{of}</span>}
        {share != null && (
          <span
            className={styles.bar}
            data-full={share >= 1 || undefined}
            style={{ '--share': Math.min(1, share) } as CSSProperties}
            aria-hidden="true"
          />
        )}
      </dd>
    </div>
  );
}
