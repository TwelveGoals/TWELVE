import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { checkinRoot, categoryColors } from '@/features/home/home';
import { useJourneyStatus, useSkillLibrary } from '@/features/journey/journeySetup';
import { practiceRoot, usePracticeStatus } from '@/features/practice/practice';
import { localDate } from '@/domain/journeyStart';
import { addDays, openCheckinWeek } from '@/domain/practice';
import { useAppNow } from '@/shared/lib/clock';
import { useCountUp } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/Icon';
import { PageHeader } from '@/shared/ui/PageHeader';
import {
  FEELINGS,
  joinNotes,
  OWN_MAX,
  saveCheckin,
  type SavedCheckin,
  splitNotes,
  updateCheckin,
  useWeekCheckin,
} from './checkin';
import styles from './CheckIn.module.css';

// The weekly check-in (#71), designed with Miri on 17.11 (one screen, direction A):
// - The week at a glance: seven days, the practised ones lit in turn, and the sessions and hours
//   counted from the logs, never typed.
// - The feeling as five drawn weathers, storm to sun, in the app's purple; before choosing, one
//   quiet line; after, a warm line that does not pretend to know how the week was.
// - What helped and what got in the way: quick shortcuts, or her own words, which become a chosen
//   shortcut of their own with a small bin to remove it. Optional.
// - After saving: a ring fills to the week's sessions against the plan, and home is next.
// - Phone: one column. From 640px: the week and the feeling beside the notes.
export function CheckInPage() {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const { data: journeyStatus } = useJourneyStatus(session);
  const { data: library } = useSkillLibrary(session?.user.id);
  const appNow = useAppNow();
  const timeZone = journeyStatus?.timeZone;
  const today = timeZone ? localDate(appNow(), timeZone) : '';
  const week = today ? openCheckinWeek(today) : null;
  const monthStart = today ? `${today.slice(0, 8)}01` : '';
  const { data: status } = usePracticeStatus(session, monthStart);
  const { data: saved } = useWeekCheckin(session?.user.id, week);

  const header = (
    <PageHeader
      title={t('home.checkin.title')}
      actions={
        <Link to={paths.home} className={styles.leave} aria-label={t('checkin.leave')}>
          <Icon name="x" />
        </Link>
      }
    />
  );
  if (!today || !status || !library || (week && saved === undefined)) return header;

  const date = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { ...options, timeZone: 'UTC' }).format(
      new Date(`${day}T00:00:00Z`),
    );

  if (!week) {
    const text = t('checkin.notOpen', {
      date: date(nextThursday(today), { weekday: 'long', day: 'numeric', month: 'long' }),
    });
    return (
      <>
        {header}
        <div className={styles.none}>
          <p>{text}</p>
          <Link to={paths.home} className={styles.secondary}>
            {t('log.none.home')}
          </Link>
        </div>
      </>
    );
  }

  const station = status.current?.confirmedAt ? status.current : status.previous;
  const logs = [...(status.current?.logs ?? []), ...(status.previous?.logs ?? [])];
  const end = addDays(week, 6);
  const inWeek = logs.filter((log) => log.practicedOn >= week && log.practicedOn <= end);

  return (
    <>
      {header}
      <CheckInForm
        week={week}
        range={t('checkin.range', {
          from: date(week, { day: 'numeric' }),
          to: date(end, { day: 'numeric', month: 'long' }),
        })}
        days={Array.from({ length: 7 }, (_, i) => addDays(week, i))}
        practised={new Set(inWeek.map((log) => log.practicedOn))}
        sessions={inWeek.length}
        minutes={inWeek.reduce((sum, log) => sum + log.minutes, 0)}
        plan={station?.sessionsPerWeek ?? null}
        colors={station ? categoryColors(library, station.skillId) : undefined}
        saved={saved ?? null}
      />
    </>
  );
}

function nextThursday(today: string) {
  const day = new Date(`${today}T00:00:00Z`).getUTCDay();
  return addDays(today, (4 - day + 7) % 7);
}

const HELP = ['sameTime', 'startSmall', 'hadTime', 'someoneCheered', 'goodMusic'] as const;
const HINDER = ['noTime', 'tired', 'busy', 'weather', 'noMood'] as const;

// Drawn weathers, storm to sun (24px grid, like the app's icons).
const WEATHER = [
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

type FormProps = {
  week: string;
  range: string;
  days: string[];
  practised: Set<string>;
  sessions: number;
  minutes: number;
  plan: number | null;
  colors: React.CSSProperties | undefined;
  // Sent already this week: the form opens with it and saving changes it.
  saved: SavedCheckin | null;
};

function CheckInForm({
  week,
  range,
  days,
  practised,
  sessions,
  minutes,
  plan,
  colors,
  saved,
}: FormProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [feeling, setFeeling] = useState<number | null>(saved ? saved.feeling - 1 : null);
  const [helped, setHelped] = useState<string[]>(() => splitNotes(saved?.helped ?? null));
  const [hindered, setHindered] = useState<string[]>(() => splitNotes(saved?.hindered ?? null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'feeling' | 'closed' | 'failed' | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const shownSessions = useCountUp(sessions);
  const hours = Math.round((minutes / 60) * 10) / 10;
  const shownHours = useCountUp(hours * 10) / 10;
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);
  const weekday = (day: string) =>
    new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow', timeZone: 'UTC' }).format(
      new Date(`${day}T00:00:00Z`),
    );

  async function save() {
    if (feeling == null) {
      setError('feeling');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const answers = {
        feeling: feeling + 1,
        helped: joinNotes(helped),
        hindered: joinNotes(hindered),
      };
      if (saved) await updateCheckin(saved.id, answers);
      else await saveCheckin({ weekStartsOn: week, ...answers });
    } catch (caught) {
      setSaving(false);
      setError((caught as { code?: string }).code === 'P0001' ? 'closed' : 'failed');
      return;
    }
    // Refreshed only on the way home, so the moment is not replaced by "already done".
    setSavedOpen(true);
  }

  const lowWeek = feeling != null && feeling <= 1;
  return (
    <div className={styles.page} style={colors} data-layout="wide">
      <div className={styles.intro}>
        <h2 className={styles.title}>{t('checkin.title')}</h2>
        {saved && (
          <p className={styles.savedNote}>
            <Icon name="check" />
            {t('checkin.savedNote')}
          </p>
        )}
        <p className={styles.range}>{range}</p>
      </div>

      <div className={styles.columns}>
        <div className={styles.column}>
          <section className={styles.card} aria-label={t('checkin.weekLabel')}>
            <ol className={styles.week}>
              {days.map((day, i) => (
                <li key={day} className={styles.day}>
                  <span
                    className={practised.has(day) ? `${styles.dot} ${styles.on}` : styles.dot}
                    style={{ '--i': i } as React.CSSProperties}
                  >
                    {practised.has(day) && <Icon name="check" />}
                  </span>
                  <span className={styles.dayName}>{weekday(day)}</span>
                </li>
              ))}
            </ol>
            <div className={styles.stats}>
              <div className={styles.stat}>
                <svg className={styles.miniRing} viewBox="0 0 64 64" aria-hidden="true">
                  <circle className={styles.miniBg} cx="32" cy="32" r="27" />
                  <circle
                    className={styles.miniFg}
                    cx="32"
                    cy="32"
                    r="27"
                    strokeDasharray="169.6"
                    strokeDashoffset={(
                      169.6 *
                      (1 - Math.min(1, plan ? sessions / plan : 1))
                    ).toFixed(1)}
                  />
                </svg>
                <p>
                  <b className="num">{number(shownSessions)}</b>
                  <span>{plan ? t('checkin.sessionsOf', { plan }) : t('checkin.sessions')}</span>
                </p>
              </div>
              <span className={styles.divider} aria-hidden="true" />
              <div className={styles.stat}>
                <span className={styles.statIcon} aria-hidden="true">
                  <Icon name="clock" />
                </span>
                <p>
                  <b className="num">{number(shownHours)}</b>
                  <span>{t('checkin.hours')}</span>
                </p>
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <h3 className={styles.question}>{t('checkin.feelQuestion')}</h3>
            <div
              className={styles.weather}
              role="radiogroup"
              aria-label={t('checkin.feelQuestion')}
            >
              {FEELINGS.map((code, i) => (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={feeling === i}
                  className={styles.w}
                  onClick={() => {
                    setFeeling(i);
                    if (error === 'feeling') setError(null);
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    {WEATHER[i]}
                  </svg>
                  <span>{t(`checkin.feel.${code}`)}</span>
                </button>
              ))}
            </div>
            <p
              key={feeling ?? 'none'}
              className={feeling == null ? `${styles.feelLine} ${styles.hint}` : styles.feelLine}
              aria-live="polite"
            >
              {feeling == null ? t('checkin.feelHint') : t(`checkin.line.${FEELINGS[feeling]!}`)}
            </p>
          </section>
        </div>

        <div className={styles.column}>
          <section className={styles.card}>
            <Notes
              title={t('checkin.helped')}
              shortcuts={HELP.map((code) => t(`checkin.help.${code}`))}
              chosen={helped}
              onChange={setHelped}
            />
            <Notes
              title={t('checkin.hindered')}
              shortcuts={HINDER.map((code) => t(`checkin.hinder.${code}`))}
              chosen={hindered}
              onChange={setHindered}
            />
          </section>

          {error && (
            <p className={styles.error} role="alert">
              {t(`checkin.errors.${error}`)}
            </p>
          )}
          <button type="button" className={styles.save} onClick={() => !saving && void save()}>
            {saving ? t('log.saving') : saved ? t('checkin.update') : t('checkin.save')}
          </button>
        </div>
      </div>

      {savedOpen && (
        <div className={styles.moment} role="status">
          <svg className={styles.mring} viewBox="0 0 150 150" aria-hidden="true">
            <defs>
              <linearGradient id="checkin-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="var(--accent)" />
                <stop offset="1" stopColor="var(--brand)" />
              </linearGradient>
            </defs>
            <circle className={styles.mbg} cx="75" cy="75" r="65" />
            <circle
              className={styles.mfg}
              cx="75"
              cy="75"
              r="65"
              style={
                {
                  '--off': 408 * (1 - Math.min(1, plan ? sessions / plan : 1)),
                } as React.CSSProperties
              }
            />
            <text x="75" y="87" textAnchor="middle" direction="ltr">
              {plan ? `${sessions}/${plan}` : sessions}
            </text>
          </svg>
          <h2 className={styles.momentTitle}>
            {lowWeek ? t('checkin.doneTitleLow') : t('checkin.doneTitle')}
          </h2>
          <p className={styles.momentText}>
            {feeling != null && `${t(`checkin.line.${FEELINGS[feeling]!}`)} `}
            {t('checkin.doneText')}
          </p>
          <button
            type="button"
            className={styles.save}
            onClick={() => {
              void queryClient.invalidateQueries({ queryKey: checkinRoot });
              void queryClient.invalidateQueries({ queryKey: practiceRoot });
              void navigate(paths.home);
            }}
            autoFocus
          >
            {t('checkin.next')}
          </button>
        </div>
      )}
    </div>
  );
}

function Notes({
  title,
  shortcuts,
  chosen,
  onChange,
}: {
  title: string;
  shortcuts: string[];
  chosen: string[];
  onChange: (notes: string[]) => void;
}) {
  const { t } = useTranslation();
  const [own, setOwn] = useState('');
  const mine = chosen.filter((note) => !shortcuts.includes(note));
  const toggle = (note: string) =>
    onChange(chosen.includes(note) ? chosen.filter((n) => n !== note) : [...chosen, note]);

  function add(event: FormEvent) {
    event.preventDefault();
    const text = own.trim();
    if (text && !chosen.includes(text)) onChange([...chosen, text]);
    setOwn('');
  }

  return (
    <div className={styles.notes}>
      <h3 className={styles.label}>
        {title}
        <small>{t('checkin.optional')}</small>
      </h3>
      <div className={styles.chips}>
        {shortcuts.map((note) => (
          <button
            key={note}
            type="button"
            className={styles.chip}
            aria-pressed={chosen.includes(note)}
            onClick={() => toggle(note)}
          >
            {note}
          </button>
        ))}
        {mine.map((note) => (
          <span key={note} className={`${styles.chip} ${styles.mine}`} aria-pressed="true">
            <bdi>{note}</bdi>
            <button
              type="button"
              className={styles.bin}
              aria-label={t('checkin.remove', { note })}
              onClick={() => toggle(note)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
              </svg>
            </button>
          </span>
        ))}
      </div>
      <form
        className={own.trim() ? `${styles.ownRow} ${styles.ready}` : styles.ownRow}
        onSubmit={add}
      >
        <input
          className={styles.own}
          value={own}
          maxLength={OWN_MAX}
          placeholder={t('checkin.ownPlaceholder')}
          aria-label={`${title} ${t('checkin.ownPlaceholder')}`}
          onChange={(event) => setOwn(event.target.value)}
        />
        <button type="submit" className={styles.add} aria-label={t('checkin.add')}>
          <Icon name="plus" />
        </button>
      </form>
    </div>
  );
}
