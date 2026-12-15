import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { FEELINGS, splitNotes } from '@/features/checkin/checkin';
import { WEATHER } from '@/features/checkin/weather';
import { categoryColors } from '@/features/home/home';
import { stationState, summaryReady } from '@/domain/journey';
import { localDate } from '@/domain/journeyStart';
import {
  addDays,
  bestValue,
  type ClockUnit,
  daysInMonth,
  plannedHours,
  reachedOn,
  toClock,
} from '@/domain/practice';
import { useAppNow } from '@/shared/lib/clock';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { PageHeader } from '@/shared/ui/PageHeader';
import { CATEGORY_ICONS } from './categoryIcons';
import { challengeIn, goalSentence, localName } from './goalText';
import { useJourneyStatus, useSkillLibrary } from './journeySetup';
import { type TimelineStation, useJourneyTimeline, useMonthLogs } from './journeyTimeline';
import { useMonthCheckins } from './monthSummary';
import styles from './MonthSummary.module.css';

// The month summary (#120, decisions of 15.12, Odelya): ready once the month has ended and its
// result is set (on the 1st when reached, on the 2nd when not). It holds the goal and its result,
// sessions and hours against the plan, the best result against the goal, and each week's feeling
// with what helped and what got in the way, in the user's own words (only she sees them).
// The 12 stations sit at the top as a small ring, this month lit. Each width has its own layout:
// phone, one column; tablet, the ring beside the month and the numbers four in a row; desktop,
// the month and its numbers beside the weeks.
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

  const show = (value: number) => {
    if (unit && CLOCK_UNITS.has(unit.code)) {
      const [major, minor] = toClock(value, unit.code as ClockUnit);
      return `${major}:${String(minor).padStart(2, '0')}`;
    }
    return unit ? `${number(value, 2)} ${localName(unit, language)}` : number(value, 2);
  };

  const plan = Math.floor(((station.sessionsPerWeek ?? 0) * daysInMonth(station.startsOn)) / 7);
  const minutes = logs.reduce((sum, log) => sum + log.minutes, 0);
  const hoursPlanned = plannedHours(
    station.startsOn,
    station.sessionsPerWeek ?? 0,
    station.minutesPerSession ?? 0,
  );
  const days = new Set(logs.map((log) => log.practicedOn)).size;
  const measured = station.metricType !== 'done' && station.metricType !== 'streak';
  const best = measured
    ? bestValue(
        logs.map((log) => log.value),
        lower,
      )
    : null;
  const reachedDay = reached ? reachedOn(station, lower, logs) : null;
  const challenge = challengeIn(station.challenge, skill, language).title;
  const next = stations.find((s) => s.monthIndex === station.monthIndex + 1);

  return (
    <div
      className={styles.page}
      data-layout="wide"
      style={categoryColors(library, station.skillId)}
    >
      <section
        className={`${styles.card} ${styles.hero}`}
        style={{ gridArea: 'hero' }}
        aria-labelledby="summary-title"
      >
        <StationsRing
          stations={stations}
          opened={station.monthIndex}
          monthStart={`${today.slice(0, 8)}01`}
          icon={(category && CATEGORY_ICONS[category.code]) ?? 'sparkle'}
        />
        <div className={styles.heroText}>
          <p className={styles.kicker}>
            {t('summary.kicker', { index: station.monthIndex, month })}
          </p>
          <h2 id="summary-title" className={styles.title}>
            {skill ? localName(skill, language) : month}
          </h2>
          <p className={styles.chip} data-state={reached ? 'reached' : 'missed'}>
            {reached && <Icon name="check" />}
            {t(`summary.states.${reached ? 'reached' : 'missed'}`)}
          </p>
          <p className={styles.goal}>
            {goalSentence(challenge, station, library.units, t, language)}
          </p>
          <p className={styles.muted}>
            {reachedDay
              ? t('summary.reachedOn', {
                  date: formatDay(reachedDay, i18n.language, { day: 'numeric', month: 'long' }),
                })
              : reached
                ? t('summary.reachedLine')
                : t('summary.missedLine')}
          </p>
        </div>
      </section>

      <dl className={styles.stats} style={{ gridArea: 'stats' }}>
        <div className={styles.stat}>
          <dt>{t('summary.sessions')}</dt>
          <dd>
            <span className={`num ${styles.big}`}>{number(logs.length)}</span>
            {plan > 0 && <span className={styles.of}>{t('summary.sessionsOf', { plan })}</span>}
          </dd>
        </div>
        <div className={styles.stat}>
          <dt>{t('summary.hours')}</dt>
          <dd>
            <span className={`num ${styles.big}`}>{number(minutes / 60, 1)}</span>
            {hoursPlanned > 0 && (
              <span className={styles.of}>
                {t('summary.hoursOf', { plan: number(hoursPlanned, 1) })}
              </span>
            )}
          </dd>
        </div>
        <div className={styles.stat}>
          <dt>{t('summary.days')}</dt>
          <dd>
            <span className={`num ${styles.big}`}>{number(days)}</span>
            <span className={styles.of}>
              {t('summary.daysOf', { total: daysInMonth(station.startsOn) })}
            </span>
          </dd>
        </div>
        {measured && (
          <div className={styles.stat}>
            <dt>{t('summary.best')}</dt>
            <dd>
              <span className={`num ${styles.big}`}>{best == null ? '–' : show(best)}</span>
              {station.target != null && (
                <span className={styles.of}>
                  {t('summary.target', { target: show(station.target) })}
                </span>
              )}
            </dd>
          </div>
        )}
      </dl>

      <section
        className={`${styles.card} ${styles.weeks}`}
        style={{ gridArea: 'weeks' }}
        aria-labelledby="weeks-title"
      >
        <h2 id="weeks-title" className={styles.cardTitle}>
          {t('summary.weeksTitle')}
        </h2>
        {checkins.length === 0 ? (
          <p className={styles.muted}>{t('summary.noCheckins')}</p>
        ) : (
          <ol className={styles.weekList}>
            {checkins.map((week) => {
              const feeling = FEELINGS[week.feeling - 1] ?? 'okay';
              const helped = splitNotes(week.helped);
              const hindered = splitNotes(week.hindered);
              return (
                <li key={week.weekStartsOn} className={styles.week}>
                  <span className={styles.weather} data-feeling={feeling} aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      {WEATHER[week.feeling - 1]}
                    </svg>
                  </span>
                  <div className={styles.weekText}>
                    <p className={styles.weekHead}>
                      <span className={styles.range}>
                        {t('checkin.range', {
                          from: formatDay(week.weekStartsOn, i18n.language, {
                            day: 'numeric',
                            month: 'short',
                          }),
                          to: formatDay(addDays(week.weekStartsOn, 6), i18n.language, {
                            day: 'numeric',
                            month: 'short',
                          }),
                        })}
                      </span>
                      <b>{t(`checkin.feel.${feeling}`)}</b>
                    </p>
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
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className={`${styles.card} ${styles.end}`} style={{ gridArea: 'end' }}>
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

const STATIONS = 12;

// The journey's 12 stations as a small ring, this month lit in the middle of its year: reached
// months in sea blue, the others quiet. Decorative: the page says everything in words.
function StationsRing({
  stations,
  opened,
  monthStart,
  icon,
}: {
  stations: TimelineStation[];
  opened: number;
  monthStart: string;
  icon: IconName;
}) {
  const point = (i: number) => {
    const angle = (i / STATIONS) * Math.PI * 2;
    return { x: 60 + 46 * Math.sin(angle), y: 60 - 46 * Math.cos(angle) };
  };
  return (
    <div className={styles.ringStage} aria-hidden="true">
      <svg className={styles.ring} viewBox="0 0 120 120" focusable="false">
        <circle className={styles.track} cx="60" cy="60" r="46" />
        {stations.map((s, i) => {
          const { x, y } = point(i);
          const lit = s.monthIndex === opened;
          return (
            <circle
              key={s.monthIndex}
              className={styles.dot}
              data-state={stationState(s, monthStart)}
              data-lit={lit || undefined}
              cx={x}
              cy={y}
              r={lit ? 8 : 5}
              style={{ '--i': i } as CSSProperties}
            />
          );
        })}
      </svg>
      <span className={styles.ringIcon}>
        <Icon name={icon} />
      </span>
    </div>
  );
}
