import { type CSSProperties, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { goalSentence, localName } from '@/features/journey/goalText';
import type { Library, SetupJourney } from '@/features/journey/journeySetup';
import { InstallSheet } from '@/features/install/InstallSheet';
import { isTouchDevice, useInstall } from '@/features/install/install';
import { usePushState } from '@/features/notifications/usePushState';
import { useInvite } from '@/features/profile/invite';
import { addDays } from '@/domain/practice';
import { useCountUp } from '@/shared/lib/motion';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { categoryColors, challengeOf, formatDay } from './home';
import styles from './BeforeStart.module.css';

const MONTHS = 12;
const WEEK = 7;

// Home before the journey starts (31.12, option A of the demo, with a little more color, Miri):
// a countdown ring with the 12 stations, the goal (or the way to choose it), the weekly plan, a
// short list to get ready for the 1st and what comes after. Each width has its own layout, with no
// empty holes (Miri, 31.12).
export function BeforeStart({
  journey,
  startsOn,
  daysLeft,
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
  const station = journey?.station;
  const ready = Boolean(station?.confirmedAt);
  const dayMonth = formatDay(startsOn, i18n.language, { day: 'numeric', month: 'long' });
  const month = formatDay(startsOn, i18n.language, { month: 'long' });
  const skill = library?.skills.find((s) => s.id === station?.skillId);
  const colors: CSSProperties | undefined =
    library && station ? categoryColors(library, station.skillId) : undefined;

  return (
    <div className={styles.layout} data-layout="wide" data-ready={ready} style={colors}>
      <Countdown
        startsOn={startsOn}
        daysLeft={daysLeft}
        dayMonth={dayMonth}
        title={
          ready
            ? t('home.setup.readyTitle', { date: dayMonth })
            : t('journeySetup.startsOn', { date: dayMonth })
        }
        skill={skill ? localName(skill, lang) : null}
      />

      {ready && station && library ? (
        <section className={`${styles.card} ${styles.goal} ${styles.enter}`} style={order(1)}>
          <span className={styles.band} aria-hidden="true" />
          <div className={styles.goalHead}>
            <h2 className={styles.label}>{t('home.before.goalFor', { month })}</h2>
            <span className={styles.chip}>
              <Icon name="check" />
              {t('home.before.confirmed')}
            </span>
          </div>
          <p className={styles.sentence}>
            {goalSentence(challengeOf(station, library, lang), station, library.units, t, lang)}
          </p>
          <div className={styles.goalFoot}>
            <p className={styles.small}>
              <Icon name="lock" />
              {t('home.setup.changeUntil', {
                until: formatDay(addDays(startsOn, -1), i18n.language, {
                  day: 'numeric',
                  month: 'long',
                }),
                date: dayMonth,
              })}
            </p>
            <Link to={paths.journeySetupGoal} className={styles.secondary}>
              <Icon name="pencil" />
              {t('home.setup.change')}
            </Link>
          </div>
        </section>
      ) : (
        <section className={`${styles.card} ${styles.start} ${styles.enter}`} style={order(1)}>
          <h2 className={styles.startTitle}>{t('home.setup.text')}</h2>
          <p className={styles.badge}>
            <Icon name="calendar" />
            {t('home.setup.daysLeft', { month, count: daysLeft })}
          </p>
          <Link to={paths.journeySetup} className={styles.primary}>
            {journey ? t('home.setup.continue') : t('home.setup.start')}
          </Link>
          <p className={styles.small}>{t('home.before.emptyIfNot', { month })}</p>
        </section>
      )}

      {ready && station?.sessionsPerWeek ? (
        <Plan sessions={station.sessionsPerWeek} minutes={station.minutesPerSession} />
      ) : null}

      <Prep dayMonth={dayMonth} />
      <Next dayMonth={dayMonth} />
    </div>
  );
}

// The place of an element in the entering order (--i, used by .enter).
const order = (i: number) => ({ '--i': i }) as CSSProperties;

// Days left in a ring: the 12 stations around it, the first lit, and an arc of the wait that passed
// (of the month before the 1st).
function Countdown({
  startsOn,
  daysLeft,
  dayMonth,
  title,
  skill,
}: {
  startsOn: string;
  daysLeft: number;
  dayMonth: string;
  title: string;
  skill: string | null;
}) {
  const { t } = useTranslation();
  // Whole days only: the count runs through fractions on its way down.
  const count = Math.round(useCountUp(daysLeft, 0, Math.min(daysLeft + 9, 31)));
  const monthLength = Number(addDays(startsOn, -1).slice(8, 10));
  const passed = Math.min(1, Math.max(0.04, 1 - daysLeft / monthLength));
  const radius = 70;
  const length = 2 * Math.PI * radius;

  return (
    <section className={`${styles.card} ${styles.hero} ${styles.enter}`} style={order(0)}>
      <div className={styles.ring}>
        <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="before-arc" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--brand)" />
              <stop offset="1" stopColor="var(--accent)" />
            </linearGradient>
          </defs>
          <circle className={styles.track} cx="100" cy="100" r={radius} />
          <circle
            className={styles.arc}
            cx="100"
            cy="100"
            r={radius}
            stroke="url(#before-arc)"
            strokeDasharray={`${length * passed} ${length}`}
            style={{ '--length': length } as CSSProperties}
          />
          {Array.from({ length: MONTHS }, (_, index) => {
            const angle = (index / MONTHS) * Math.PI * 2;
            return (
              <circle
                key={index}
                className={index === 0 ? styles.dotFirst : styles.dot}
                cx={(100 + 90 * Math.sin(angle)).toFixed(2)}
                cy={(100 - 90 * Math.cos(angle)).toFixed(2)}
                r={index === 0 ? 7 : 4.5}
              />
            );
          })}
        </svg>
        <p className={styles.count}>
          <span className={styles.countWord}>{t('home.before.more')}</span>
          <b className={styles.number}>{count}</b>
          <span className={styles.countWord}>{t('home.before.days', { count: daysLeft })}</span>
          <span className={styles.until}>{t('home.before.until', { date: dayMonth })}</span>
        </p>
      </div>
      <div className={styles.heroText}>
        <p className={styles.eyebrow}>{t('home.before.eyebrow')}</p>
        <h2 className={styles.heroTitle}>{title}</h2>
        <p className={styles.station}>
          {t('home.before.station')}
          {skill ? <> · {skill}</> : null}
        </p>
      </div>
    </section>
  );
}

// The weekly plan she set: sessions a week and minutes each, the days left to her.
function Plan({ sessions, minutes }: { sessions: number; minutes: number | null }) {
  const { t } = useTranslation();
  return (
    <section className={`${styles.card} ${styles.plan} ${styles.enter}`} style={order(2)}>
      <h2 className={styles.label}>{t('home.before.plan.title')}</h2>
      <div className={styles.week} aria-hidden="true">
        {Array.from({ length: WEEK }, (_, index) => (
          <span key={index} data-on={index < sessions} />
        ))}
      </div>
      <p className={styles.planText}>
        {t('home.before.plan.sessions', { count: sessions })}
        {minutes ? <> · {t('home.before.plan.minutes', { count: minutes })}</> : null}
      </p>
      <p className={styles.small}>{t('home.before.plan.days')}</p>
    </section>
  );
}

type Step = {
  key: 'notifications' | 'install' | 'invite';
  icon: IconName;
  tone: 'brand' | 'accent' | 'warm';
  done?: boolean;
  action: ReactNode;
};

// Getting ready for the 1st: phone notifications, the app on the home screen, a friend to join.
// The first two show when they are done; the invite is not tracked (nothing is stored).
function Prep({ dayMonth }: { dayMonth: string }) {
  const { t } = useTranslation();
  const [push] = usePushState();
  const { installed, canPrompt } = useInstall();
  const [installing, setInstalling] = useState(false);
  const { invite, outcome, url } = useInvite();

  const steps: Step[] = [];
  if (push && push !== 'unavailable') {
    steps.push({
      key: 'notifications',
      icon: 'bell',
      tone: 'brand',
      done: push === 'on',
      action: (
        <Link to={paths.settings} className={styles.stepAction}>
          {t('home.before.prep.notifications.action')}
        </Link>
      ),
    });
  }
  if (installed || canPrompt || isTouchDevice()) {
    steps.push({
      key: 'install',
      icon: 'phone',
      tone: 'accent',
      done: installed,
      action: (
        <button type="button" className={styles.stepAction} onClick={() => setInstalling(true)}>
          {t('home.before.prep.install.action')}
        </button>
      ),
    });
  }
  steps.push({
    key: 'invite',
    icon: 'users',
    tone: 'warm',
    action: (
      <button type="button" className={styles.stepAction} onClick={() => void invite()}>
        <Icon name="share" />
        {t('home.before.prep.invite.action')}
      </button>
    ),
  });

  const tracked = steps.filter((step) => step.done !== undefined);
  const done = tracked.filter((step) => step.done).length;

  return (
    <section className={`${styles.card} ${styles.prep} ${styles.enter}`} style={order(3)}>
      <div className={styles.prepHead}>
        <h2 className={styles.label}>{t('home.before.prep.title', { date: dayMonth })}</h2>
        {tracked.length > 0 ? (
          <span className={styles.progress}>
            {t('home.before.prep.done', { done, total: tracked.length })}
          </span>
        ) : null}
      </div>
      <ul className={styles.steps}>
        {steps.map((step) => (
          <li key={step.key} className={styles.step} data-tone={step.tone} data-done={step.done}>
            <span className={styles.stepIcon} aria-hidden="true">
              <Icon name={step.done ? 'check' : step.icon} />
            </span>
            <span className={styles.stepText}>
              <b>{t(`home.before.prep.${step.key}.title`)}</b>
              <small>
                {step.done
                  ? t(`home.before.prep.${step.key as 'notifications' | 'install'}.done`)
                  : t(`home.before.prep.${step.key}.text`)}
              </small>
            </span>
            {step.done ? null : step.action}
          </li>
        ))}
      </ul>
      <p className={styles.status} role="status">
        {outcome === 'copied' && t('invite.copied')}
        {outcome === 'manual' && (
          <>
            {t('invite.manual')} <bdi dir="ltr">{url}</bdi>
          </>
        )}
      </p>
      {installing ? <InstallSheet onClose={() => setInstalling(false)} /> : null}
    </section>
  );
}

// What comes after the 1st: the lock, the weekly check-in and the month's summary.
function Next({ dayMonth }: { dayMonth: string }) {
  const { t } = useTranslation();
  const items: { key: 'lock' | 'checkin' | 'summary'; icon: IconName }[] = [
    { key: 'lock', icon: 'lock' },
    { key: 'checkin', icon: 'calendar' },
    { key: 'summary', icon: 'trophy' },
  ];
  return (
    <section className={`${styles.card} ${styles.next} ${styles.enter}`} style={order(4)}>
      <h2 className={styles.label}>{t('home.before.next.title')}</h2>
      <ol className={styles.nextList}>
        {items.map(({ key, icon }) => (
          <li key={key} className={styles.nextItem}>
            <span className={styles.nextIcon} aria-hidden="true">
              <Icon name={icon} />
            </span>
            <span>
              <b>{t(`home.before.next.${key}.title`, { date: dayMonth })}</b>
              <small>{t(`home.before.next.${key}.text`)}</small>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
