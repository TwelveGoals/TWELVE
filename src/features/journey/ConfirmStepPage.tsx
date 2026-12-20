import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { PushPrompt } from '@/features/notifications/PushPrompt';
import { hasJourneyStarted, startOfDay } from '@/domain/journeyStart';
import { useAppNow } from '@/shared/lib/clock';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { CATEGORY_ICONS } from './categoryIcons';
import { goalConditions, goalTarget, localName } from './goalText';
import {
  confirmGoal,
  journeyKey,
  useSetupJourney,
  useSkillLibrary,
  type Library,
  type SetupJourney,
} from './journeySetup';
import styles from './ConfirmStep.module.css';

// Journey setup, step 3 of 3: confirm and lock (issue #53, product rule 3).
// Decisions of 12.11 (Miri), chosen on two rounds of live demos:
// - Locking should feel like a start. The 12-station ring is the hero: the challenge in its middle
//   (icon and skill); the user's words just below it, where any length fits; the number and the
//   plan as small chips.
// - The ring is calm: the coming months in a soft tint of the category's color, the first month
//   larger with a soft glow, and the months' names around it. Turning on "I'm in" lights the whole
//   year in turn, once. A few soft particles rise in the background. Everything else keeps the
//   app's look, the purple action included.
// - One sentence turns the plan into hours for the month.
// - A gentle countdown to the lock. The note that the goal can change until then, and that nobody
//   can change it after, not even the app's admins, sits right above the button.
// - "I'm in" switch, then "Confirm. It locks on <date>" (wording of 13.11: the lock is on the 1st). After it: a burst of color and "You're on your way".
// - Reduced motion: the same screens, still.
// - Right after locking, phone reminders are offered once (#73), where the device can take them.
export function ConfirmStepPage() {
  const { t } = useTranslation();
  const appNow = useAppNow();
  const { data: session } = useSession();
  const library = useSkillLibrary(session?.user.id);
  const status = useSetupJourney(session, appNow);

  if (library.isPending || status.isPending) return null;
  if (library.isError || status.isError) {
    return (
      <p role="alert" className={styles.alert}>
        {t('auth.errors.generic')}
      </p>
    );
  }

  const { journey, timeZone, ended } = status.data;
  // The journey has begun and has no next month to choose (#94).
  if (ended) return <Navigate to={paths.journey} replace />;
  if (!journey?.station.skillId) return <Navigate to={paths.journeySetup} replace />;
  if (hasJourneyStarted(journey.startsOn, appNow(), timeZone)) {
    return <Navigate to={paths.journey} replace />;
  }
  const { station } = journey;
  if (!station.metricType || !station.sessionsPerWeek || !station.minutesPerSession) {
    return <Navigate to={paths.journeySetupGoal} replace />;
  }

  return <Confirm journey={journey} library={library.data} timeZone={timeZone} />;
}

type ConfirmProps = { journey: SetupJourney; library: Library; timeZone: string };

function Confirm({ journey, library, timeZone }: ConfirmProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: session } = useSession();
  const [inside, setInside] = useState(false);
  const [error, setError] = useState<'inside' | 'blocked' | 'failed' | null>(null);
  const [saving, setSaving] = useState(false);
  // Set when the user locked on this visit, to celebrate once.
  const [justLocked, setJustLocked] = useState(false);
  // Counts the times "I'm in" was turned on; each one lights the year once.
  const [sweeps, setSweeps] = useState(0);

  const { station } = journey;
  const skill = library.skills.find((s) => s.id === station.skillId);
  const category = library.categories.find((c) => c.id === skill?.category_id);
  const words =
    station.challenge ??
    (skill
      ? ((language === 'he' ? skill.description_he : skill.description_en) ??
        localName(skill, language))
      : '');
  const target = goalTarget(station, library.units, t, language) || t('goal.metrics.done');
  const date = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { ...options, timeZone: 'UTC' }).format(
      new Date(`${journey.startsOn}T00:00:00Z`),
    );
  const dayMonth = date({ day: 'numeric', month: 'long' });
  const month = date({ month: 'long' });
  const start = new Date(`${journey.startsOn}T00:00:00Z`);
  const months = Array.from({ length: STATIONS }, (_, i) =>
    new Intl.DateTimeFormat(i18n.language, {
      month: i === 0 ? 'long' : 'short',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1))),
  );
  const daysInMonth = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const hours =
    Math.round(
      (((station.sessionsPerWeek ?? 0) * (station.minutesPerSession ?? 0) * daysInMonth) / 7 / 60) *
        2,
    ) / 2;
  // The category's color for what belongs to this challenge (tokens --cat-* and --grad-cat-*).
  const code = category?.code ?? 'habits';
  const colors = {
    '--cat': `var(--cat-${code})`,
    '--cat-grad': `var(--grad-cat-${code})`,
  } as CSSProperties;

  const lock = async () => {
    if (saving) return;
    if (!inside) return setError('inside');
    setError(null);
    setSaving(true);
    try {
      await confirmGoal(station.id);
      setJustLocked(true);
      await queryClient.invalidateQueries({ queryKey: journeyKey(session?.user.id) });
    } catch (caught) {
      const errorCode = (caught as { code?: string }).code;
      // P0001: the month began while the screen was open. 23514: blocked or incomplete since step 2.
      if (errorCode === 'P0001') return void navigate(paths.journey, { replace: true });
      setError(errorCode === '23514' ? 'blocked' : 'failed');
    } finally {
      setSaving(false);
    }
  };

  const ring = (
    <Ring
      icon={(category && CATEGORY_ICONS[category.code]) ?? 'sparkle'}
      skill={skill ? localName(skill, language) : ''}
      months={months}
      sweep={sweeps}
    />
  );
  const sentence = (
    <p className={styles.sentence}>
      {t('journeySetup.confirm.hours', {
        month,
        hours: new Intl.NumberFormat(i18n.language).format(hours),
      })}
    </p>
  );
  const chips = (
    <ul className={styles.chips}>
      <li>
        <Icon name="trophy" />
        {target}
      </li>
      {goalConditions(station, t).map((condition) => (
        <li key={condition}>
          <Icon name="check" />
          {condition}
        </li>
      ))}
      <li>
        <Icon name="calendar" />
        {t('journeySetup.confirm.sessions', { n: station.sessionsPerWeek ?? 0 })}
      </li>
      <li>
        <Icon name="clock" />
        {t('journeySetup.confirm.minutes', { n: station.minutesPerSession ?? 0 })}
      </li>
    </ul>
  );

  if (station.confirmedAt) {
    return (
      <section
        className={justLocked ? `${styles.page} ${styles.celebrate}` : styles.page}
        style={colors}
      >
        <Particles />
        {justLocked && <Burst />}
        <p className={styles.visuallyHidden} role="status">
          {justLocked ? t('journeySetup.confirm.done.announce') : ''}
        </p>
        <header className={styles.hero}>
          <span className={styles.kicker}>{t('journeySetup.confirm.done.kicker', { month })}</span>
          <h1 className={styles.heroTitle}>{t('journeySetup.confirm.done.title')}</h1>
          <p className={styles.heroText}>
            {t('journeySetup.confirm.done.text', { date: dayMonth })}
          </p>
        </header>
        {ring}
        <p className={styles.wordsLine}>{words}</p>
        {chips}
        {justLocked && <PushPrompt />}
        <Link to={paths.home} className={styles.cta}>
          {t('journeySetup.confirm.done.home')}
        </Link>
        <Link to={paths.journeySetupGoal} className={styles.quiet}>
          {t('journeySetup.confirm.done.change')}
        </Link>
      </section>
    );
  }

  return (
    <section className={styles.page} style={colors}>
      <Particles />
      <div className={styles.top}>
        <Link to={paths.journeySetupGoal} className={styles.quiet}>
          {t('journeySetup.back')}
        </Link>
        <span className={styles.step}>{t('journeySetup.step', { step: 3, total: 3 })}</span>
      </div>
      <ol className={styles.dots} aria-hidden="true">
        <li />
        <li />
        <li className={styles.dotOn} />
      </ol>

      <header className={styles.hero}>
        <h1 className={styles.heroTitle}>{t('journeySetup.confirm.title', { month })}</h1>
        <p className={styles.heroText}>
          {journey.monthIndex === 1
            ? t('journeySetup.confirm.intro')
            : t('journeySetup.confirm.introNext', { n: journey.monthIndex })}
        </p>
        <Countdown startsOn={journey.startsOn} timeZone={timeZone} />
      </header>

      {ring}
      <p className={styles.wordsLine}>{words}</p>
      {sentence}
      {chips}

      <div className={styles.commit}>
        <p className={styles.note}>
          <Icon name="lock" />
          {t('journeySetup.confirm.note', { date: dayMonth })}
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={inside}
          aria-describedby={error === 'inside' ? 'inside-error' : undefined}
          className={styles.promise}
          onClick={() => {
            if (!inside) setSweeps((count) => count + 1);
            setInside(!inside);
            setError(null);
          }}
        >
          <span className={styles.switch} aria-hidden="true">
            <span className={styles.knob} />
          </span>
          <span className={styles.promiseText}>
            <span className={styles.promiseTitle}>{t('journeySetup.confirm.insideTitle')}</span>
            <span className={styles.promiseDetail}>
              {t('journeySetup.confirm.inside', { date: dayMonth })}
            </span>
          </span>
        </button>
        {error === 'inside' && (
          <p id="inside-error" className={styles.error}>
            {t('journeySetup.confirm.errors.inside')}
          </p>
        )}
        {error === 'blocked' && (
          <p role="alert" className={styles.alert}>
            {t('journeySetup.confirm.errors.blocked')}{' '}
            <Link to={paths.journeySetupGoal}>{t('journeySetup.confirm.errors.backToGoal')}</Link>
          </p>
        )}
        {error === 'failed' && (
          <p role="alert" className={styles.alert}>
            {t('auth.errors.generic')}
          </p>
        )}
        <button
          type="button"
          className={inside ? `${styles.lock} ${styles.lockArmed}` : styles.lock}
          aria-busy={saving || undefined}
          onClick={() => void lock()}
        >
          <Icon name="lock" className={saving ? styles.clack : undefined} />
          {t('journeySetup.confirm.lock', { date: dayMonth })}
        </button>
      </div>
    </section>
  );
}

// "18 days · 11:21:27 until we start", ticking each second, to midnight on the 1st in the user's
// time zone, on the product clock (so the test clock moves it too).
function Countdown({ startsOn, timeZone }: { startsOn: string; timeZone: string }) {
  const { t } = useTranslation();
  const appNow = useAppNow();
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setTick((tick) => tick + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  let seconds = Math.max(
    0,
    Math.floor((startOfDay(startsOn, timeZone).getTime() - appNow().getTime()) / 1000),
  );
  const days = Math.floor(seconds / 86_400);
  seconds -= days * 86_400;
  const clock = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');

  return (
    <p className={styles.countdown}>
      <span className={styles.beat} aria-hidden="true" />
      <span>
        {t('journeySetup.confirm.countdown', { days })} <bdi className={styles.clock}>{clock}</bdi>
      </span>
    </p>
  );
}

const STATIONS = 12;
const SPARKS = 10;

type RingProps = {
  icon: IconName;
  skill: string;
  // The 12 months from the first, for the labels around the ring.
  months: string[];
  // Changes each time the year should light up once.
  sweep: number;
};

// The journey's 12 stations as a ring, the months' names around it and the challenge in its
// middle. The first station, this month, is larger with a soft glow. When asked, the whole year
// lights up in turn, once. After locking, the stations appear in turn and the first one pops with
// sparks. Only the icon and the skill's name sit inside (60 characters at most, two lines at most),
// so nothing can spill out of the ring. Decorative except for the name.
function Ring({ icon, skill, months, sweep }: RingProps) {
  const point = (index: number, radius: number) => {
    const angle = (index / STATIONS) * Math.PI * 2;
    return { x: 145 + radius * Math.sin(angle), y: 145 - radius * Math.cos(angle) };
  };
  const first = point(0, 120);

  return (
    <div className={styles.stage}>
      <svg className={styles.ring} viewBox="-26 -26 342 342" aria-hidden="true" focusable="false">
        <circle className={styles.track} cx="145" cy="145" r="120" />
        <g key={sweep} className={sweep ? styles.sweep : undefined}>
          {Array.from({ length: STATIONS - 1 }, (_, i) => {
            const { x, y } = point(i + 1, 120);
            return (
              <circle
                key={i}
                className={styles.station}
                cx={x}
                cy={y}
                r="8"
                style={{ '--i': i } as CSSProperties}
              />
            );
          })}
        </g>
        {months.map((name, i) => {
          const { x, y } = point(i, 146);
          return (
            <text
              key={name}
              className={i === 0 ? `${styles.month} ${styles.monthNow}` : styles.month}
              x={x}
              y={y + 4}
              textAnchor="middle"
            >
              {name}
            </text>
          );
        })}
        {Array.from({ length: SPARKS }, (_, i) => {
          const angle = (i / SPARKS) * Math.PI * 2;
          return (
            <circle
              key={`spark-${i}`}
              className={styles.spark}
              cx={first.x}
              cy={first.y}
              r={i % 2 ? 2.5 : 3.5}
              style={
                {
                  '--dx': `${Math.cos(angle) * 34}px`,
                  '--dy': `${Math.sin(angle) * 34}px`,
                } as CSSProperties
              }
            />
          );
        })}
        <circle className={styles.halo} cx={first.x} cy={first.y} r="22" />
        <circle className={styles.here} cx={first.x} cy={first.y} r="14" />
      </svg>
      <div className={styles.center}>
        <span className={styles.icon}>
          <Icon name={icon} />
        </span>
        <span className={styles.skill}>{skill}</span>
      </div>
    </div>
  );
}

const PARTICLES = 14;

// A few soft dots in the category's color, rising slowly behind the page. Decorative.
function Particles() {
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

const PIECES = 36;

// A burst of colored dots and strips across the screen, once, right after locking. Decorative.
function Burst() {
  return (
    <div className={styles.burst} aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + (i % 3) * 0.17;
        const distance = 140 + ((i * 37) % 120);
        return (
          <span
            key={i}
            className={styles.piece}
            style={
              {
                '--x': `${Math.cos(angle) * distance}px`,
                '--y': `${Math.sin(angle) * distance - 60}px`,
                '--turn': `${(i * 47) % 360}deg`,
                '--delay': `${(i % 6) * 25}ms`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
