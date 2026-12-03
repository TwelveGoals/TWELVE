import { useQueryClient } from '@tanstack/react-query';
import { type CSSProperties, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type { TFunction } from 'i18next';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { CATEGORY_ICONS } from '@/features/journey/categoryIcons';
import { challengeIn, goalConditions, goalSentence, localName } from '@/features/journey/goalText';
import {
  journeyKey,
  type Library,
  useJourneyStatus,
  useSkillLibrary,
} from '@/features/journey/journeySetup';
import { localDate } from '@/domain/journeyStart';
import {
  addDays,
  bestValue,
  type ClockUnit,
  fromClock,
  gapToTarget,
  loggableDays,
  meetsGoal,
  meetsNumber,
  type Moment,
  momentAfterLog,
  sessionsInWeek,
  toClock,
} from '@/domain/practice';
import { useAppNow } from '@/shared/lib/clock';
import { Icon } from '@/shared/ui/Icon';
import { Wheel } from '@/shared/ui/Wheel';
import { Celebration } from './Celebration';
import { LogSheet } from './LogSheet';
import { gapWords as gapWordsOf } from './gapWords';
import { type PracticeStation, practiceRoot, saveLog, usePracticeStatus } from './practice';
import styles from './LogPractice.module.css';

// Logging a practice session (#69). Designed with Miri over five live demos (16.11): quick to fill
// right after practice, and encouraging.
// - Two different times: the whole session (minutes, for the plan and the gap) and, only if the
//   user tried the challenge today, the attempt's own result against the goal.
// - The result is picked on wheels for time goals and typed for numbers; a done-or-not goal asks
//   "Did you do it?"; a streak asks nothing, the database counts the days.
// - While typing, one plain sentence says where the result stands: the goal, a new best, or how
//   much is left ("1 minute 40 seconds faster").
// - After saving: the goal reached gets the full celebration; a new best or a full week a short
//   moment; any other session goes straight home, where the ring celebrates it (#70).
// - Without a goal to log (no journey, before the start, an empty month) the screen explains why.
export function LogPracticePage() {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const { data: journeyStatus } = useJourneyStatus(session);
  const { data: library } = useSkillLibrary(session?.user.id);
  const appNow = useAppNow();
  const timeZone = journeyStatus?.timeZone;
  const today = timeZone ? localDate(appNow(), timeZone) : '';
  const monthStart = today ? `${today.slice(0, 8)}01` : '';
  const { data: status } = usePracticeStatus(session, monthStart);

  const heading = <h1 className={styles.kicker}>{t('nav.logPractice')}</h1>;
  if (!status || !library) return <LogSheet>{heading}</LogSheet>;

  const choices = [status.current, status.previous]
    .filter((station): station is PracticeStation => Boolean(station?.confirmedAt))
    .flatMap((station) => loggableDays(station.startsOn, today).map((day) => ({ day, station })))
    .sort((a, b) => b.day.localeCompare(a.day));

  if (choices.length === 0) {
    const date = (day: string, options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(i18n.language, { ...options, timeZone: 'UTC' }).format(
        new Date(`${day}T00:00:00Z`),
      );
    let text = t('log.none.noJourney');
    let link: { to: string; label: string } = {
      to: paths.journeySetup,
      label: t('log.none.setup'),
    };
    if (status.journeyStartsOn && today < status.journeyStartsOn) {
      text = t('log.none.beforeStart', {
        date: date(status.journeyStartsOn, { day: 'numeric', month: 'long' }),
      });
      link = { to: paths.home, label: t('log.none.home') };
    } else if (status.journeyStartsOn) {
      text = t('log.none.empty', { month: date(monthStart, { month: 'long' }) });
      link = { to: paths.home, label: t('log.none.home') };
    }
    return (
      <LogSheet>
        {heading}
        <div className={styles.none}>
          <p>{text}</p>
          <Link to={link.to} className={styles.secondary}>
            {link.label}
          </Link>
        </div>
      </LogSheet>
    );
  }

  return (
    <LogSheet>
      {heading}
      <LogForm choices={choices} today={today} library={library} />
    </LogSheet>
  );
}

type Choice = { day: string; station: PracticeStation };

const MINUTES = [15, 30, 45, 60];
const OTHER_MINUTES = Array.from({ length: 300 }, (_, i) => i + 1);
const CLOCK_UNITS = new Set(['seconds', 'minutes', 'hours']);

function LogForm({
  choices,
  today,
  library,
}: {
  choices: Choice[];
  today: string;
  library: Library;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  // Minutes counted by home's timer (demo 5), offered first.
  const location = useLocation();
  const timerMinutes = (location.state as { timerMinutes?: number } | null)?.timerMinutes ?? null;

  const [picked, setDay] = useState(choices[0]!.day);
  // The chosen day can leave the list (midnight passes, or the month changes after a save): fall
  // back to the first day still open instead of failing. The day and its station come from the
  // same choice, so a save never pairs a day with another month's station.
  const { day, station } = choices.find((choice) => choice.day === picked) ?? choices[0]!;
  const plan = station.minutesPerSession ?? 30;
  const unit = library.units.find((u) => u.id === station.unitId);
  const lower = unit?.lower_is_harder ?? false;
  const clockUnit =
    (station.metricType === 'time' || station.metricType === 'duration') &&
    CLOCK_UNITS.has(unit?.code ?? '')
      ? (unit!.code as ClockUnit)
      : null;
  const best = bestValue(
    station.logs.map((log) => log.value),
    lower,
  );

  const [minutes, setMinutes] = useState(timerMinutes ?? plan);
  const [otherMinutes, setOtherMinutes] = useState(false);
  const [attempt, setAttempt] = useState(false);
  const [clock, setClock] = useState<[number, number]>(() =>
    toClock(best ?? station.target ?? 0, clockUnit ?? 'minutes'),
  );
  const [number, setNumber] = useState('');
  const [done, setDone] = useState<boolean | null>(null);
  const [answers, setAnswers] = useState<Record<string, boolean | null>>({});
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'closed' | 'failed' | null>(null);
  const [moment, setMoment] = useState<{ kind: Exclude<Moment, null>; text: string } | null>(null);

  const skill = library.skills.find((s) => s.id === station.skillId);
  const category = library.categories.find((c) => c.id === skill?.category_id);
  const code = category?.code ?? 'habits';
  const colors = {
    '--cat': `var(--cat-${code})`,
    '--cat-grad': `var(--grad-cat-${code})`,
  } as CSSProperties;
  const { title: challenge, own } = challengeIn(station.challenge, skill, language);
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${station.startsOn}T00:00:00Z`),
  );

  // The attempt's result, in the goal's unit.
  const canMeasure = station.metricType !== 'streak' && station.metricType !== null;
  const measuresNumber = canMeasure && station.metricType !== 'done';
  const parsed = Number(number.replace(',', '.'));
  const value =
    !attempt || !measuresNumber
      ? null
      : clockUnit
        ? fromClock(clock[0], clock[1], clockUnit)
        : number.trim() && parsed > 0
          ? parsed
          : null;
  const conditionsMet = attempt ? station.conditions.filter((c) => answers[c] === true) : [];
  const log = { value, done: attempt && done === true, conditionsMet };
  const meets = attempt && meetsGoal(station, lower, log);

  const gapWords = (gap: number) =>
    gapWordsOf(
      gap,
      {
        clockUnit,
        lower,
        unitName: unit ? localName(unit, language) : '',
        language: i18n.language,
      },
      t,
    );

  let feedback: { text: string; good: boolean } | null = null;
  if (attempt && canMeasure) {
    const numberOk =
      station.metricType === 'done'
        ? done === true
        : value != null && meetsNumber(value, station.target ?? 0, lower);
    const missing = station.conditions.filter((c) => answers[c] === false);
    if (meets) feedback = { text: t('log.feedback.reached'), good: true };
    else if (numberOk && missing.length > 0)
      feedback = {
        text: t('log.feedback.almost', {
          missing: goalConditions({ ...station, conditions: missing }, t).join(', '),
        }),
        good: true,
      };
    else if (numberOk) feedback = { text: t('log.feedback.numberOk'), good: true };
    else if (station.metricType === 'done' && done === false)
      feedback = { text: t('log.feedback.notYet'), good: false };
    else if (value != null && station.target != null) {
      const gap = gapWords(gapToTarget(value, station.target, lower));
      const record = best != null && value !== best && bestValue([best, value], lower) === value;
      feedback = record
        ? { text: t('log.feedback.recordGap', { gap }), good: true }
        : { text: t('log.feedback.gap', { gap }), good: false };
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    const sessionsBefore = sessionsInWeek(
      station.logs.map((l) => l.practicedOn),
      day,
    );
    const next = momentAfterLog({
      reachedBefore: station.result === 'reached',
      meetsGoal: meets,
      value,
      previousBest: best,
      lowerIsHarder: lower,
      sessionsBefore,
      sessionsPerWeek: station.sessionsPerWeek,
    });
    try {
      await saveLog({
        stationId: station.id,
        practicedOn: day,
        minutes,
        value,
        done: log.done,
        conditionsMet,
        note: note.trim() || null,
      });
    } catch (caught) {
      setSaving(false);
      setError((caught as { code?: string }).code === 'P0001' ? 'closed' : 'failed');
      return;
    }
    void queryClient.invalidateQueries({ queryKey: practiceRoot });
    void queryClient.invalidateQueries({ queryKey: journeyKey(session?.user.id) });
    if (next === 'reached') {
      setMoment({ kind: 'reached', text: t('log.moment.reachedText', { month }) });
    } else if (next === 'record' && value != null && station.target != null) {
      setMoment({
        kind: 'record',
        text: t('log.moment.recordText', {
          gap: gapWords(gapToTarget(value, station.target, lower)),
        }),
      });
      window.setTimeout(() => navigate(paths.home, { state: { logged: day } }), 2400);
    } else if (next === 'week') {
      setMoment({
        kind: 'week',
        text: t('log.moment.weekText', { count: station.sessionsPerWeek ?? 0 }),
      });
      window.setTimeout(() => navigate(paths.home, { state: { logged: day } }), 2400);
    } else {
      navigate(paths.home, { state: { logged: day } });
    }
  }

  const dayLabel = (d: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${d}T00:00:00Z`));
  const yesterday = addDays(today, -1);
  const has = (d: string) => choices.some((c) => c.day === d);
  const quickDay = day === today ? 'today' : day === yesterday ? 'yesterday' : 'other';
  const [otherDay, setOtherDay] = useState(quickDay === 'other');

  const planned = MINUTES.includes(plan) ? MINUTES : [...MINUTES, plan].sort((a, b) => a - b);
  // With the timer: its minutes first, then the usual ones (as in demo 5).
  const minuteChips = timerMinutes
    ? [timerMinutes, ...planned.filter((m) => m !== timerMinutes)].slice(0, 5)
    : planned;
  const yesNo = (current: boolean | null, set: (v: boolean) => void, label: string) => (
    <div className={styles.yesNo} role="group" aria-label={label}>
      <button type="button" aria-pressed={current === true} onClick={() => set(true)}>
        {t('log.yes')}
      </button>
      <button type="button" aria-pressed={current === false} onClick={() => set(false)}>
        {t('log.no')}
      </button>
    </div>
  );

  return (
    <div className={styles.form} style={colors}>
      <div className={styles.head}>
        <span className={styles.icon}>
          <Icon name={CATEGORY_ICONS[code] ?? 'sparkle'} />
        </span>
        <div>
          <h2 className={styles.title}>{t('log.title')}</h2>
          <p className={styles.goal}>
            {goalSentence(challenge, station, library.units, t, language)}
          </p>
          {own && (
            <p className={styles.own}>
              “<bdi>{own}</bdi>”
            </p>
          )}
        </div>
      </div>

      <div className={styles.block}>
        <p className={styles.question}>{t('log.day.label')}</p>
        <div className={styles.chips}>
          {has(today) && (
            <button
              type="button"
              className={styles.chip}
              aria-pressed={!otherDay && day === today}
              onClick={() => {
                setOtherDay(false);
                setDay(today);
              }}
            >
              {t('log.day.today')}
            </button>
          )}
          {has(yesterday) && (
            <button
              type="button"
              className={styles.chip}
              aria-pressed={!otherDay && day === yesterday}
              onClick={() => {
                setOtherDay(false);
                setDay(yesterday);
              }}
            >
              {t('log.day.yesterday')}
            </button>
          )}
          {choices.length > 2 && (
            <button
              type="button"
              className={styles.chip}
              aria-pressed={otherDay}
              onClick={() => setOtherDay(true)}
            >
              {t('log.day.other')}
            </button>
          )}
        </div>
        {otherDay && (
          <select
            className={styles.select}
            aria-label={t('log.day.pick')}
            value={day}
            onChange={(event) => setDay(event.target.value)}
          >
            {choices.map((choice) => (
              <option key={choice.day} value={choice.day}>
                {dayLabel(choice.day)}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className={styles.block}>
        <p className={styles.question}>
          {timerMinutes ? (
            t('log.minutes.fromTimer')
          ) : (
            <>
              {t('log.minutes.question')}
              <small>{t('log.minutes.hint')}</small>
            </>
          )}
        </p>
        <div className={styles.chips}>
          {minuteChips.map((option) => (
            <button
              key={option}
              type="button"
              className={styles.minute}
              aria-pressed={!otherMinutes && minutes === option}
              onClick={() => {
                setOtherMinutes(false);
                setMinutes(option);
              }}
            >
              <bdi>{option}</bdi>
              <small>
                {option === timerMinutes
                  ? t('log.minutes.timer')
                  : option === plan
                    ? t('log.minutes.plan')
                    : t('log.minutes.unit')}
              </small>
            </button>
          ))}
          <button
            type="button"
            className={styles.minute}
            aria-pressed={otherMinutes}
            onClick={() => setOtherMinutes(true)}
          >
            {t('log.minutes.other')}
          </button>
        </div>
        {otherMinutes && (
          <div className={styles.wheels}>
            <Wheel
              values={OTHER_MINUTES}
              value={minutes}
              onChange={setMinutes}
              label={t('log.minutes.custom')}
            />
          </div>
        )}
      </div>

      {canMeasure && (
        <div className={styles.attempt}>
          <button
            type="button"
            role="switch"
            aria-checked={attempt}
            className={styles.attemptHead}
            onClick={() => setAttempt(!attempt)}
          >
            <span>
              {t('log.attempt.title')}
              <small>{t('log.attempt.hint')}</small>
            </span>
            <i className={styles.switch} aria-hidden="true" />
          </button>

          {attempt && (
            <div className={styles.attemptBody}>
              {station.metricType === 'done' ? (
                <>
                  <p className={styles.question}>{t('log.result.done')}</p>
                  {yesNo(done, setDone, t('log.result.done'))}
                </>
              ) : (
                <>
                  <p className={styles.question}>
                    {t(`log.result.${station.metricType}` as 'log.result.time')}
                    <small>{t('log.result.hint')}</small>
                  </p>
                  {clockUnit ? (
                    <div className={styles.wheels}>
                      <Wheel
                        values={Array.from(
                          { length: clockUnit === 'hours' ? 25 : 181 },
                          (_, i) => i,
                        )}
                        value={clock[0]}
                        onChange={(major) => setClock([major, clock[1]])}
                        label={t(clockUnit === 'hours' ? 'log.wheel.hours' : 'log.wheel.minutes')}
                        format={(v) => String(v).padStart(2, '0')}
                      />
                      <span className={styles.colon} aria-hidden="true">
                        :
                      </span>
                      <Wheel
                        values={Array.from({ length: 60 }, (_, i) => i)}
                        value={clock[1]}
                        onChange={(minor) => setClock([clock[0], minor])}
                        label={t(clockUnit === 'hours' ? 'log.wheel.minutes' : 'log.wheel.seconds')}
                        format={(v) => String(v).padStart(2, '0')}
                      />
                    </div>
                  ) : (
                    <label className={styles.number}>
                      <input
                        inputMode="decimal"
                        value={number}
                        onChange={(event) => setNumber(event.target.value)}
                        aria-label={t(`log.result.${station.metricType}` as 'log.result.time')}
                      />
                      <span>{unit ? localName(unit, language) : ''}</span>
                    </label>
                  )}
                </>
              )}

              {station.conditions.map((condition) => {
                const question =
                  condition === 'audience'
                    ? t('log.condition.audience', { count: station.audienceSize ?? 0 })
                    : t(`log.condition.${condition}` as 'log.condition.one_go');
                return (
                  <div key={condition} className={styles.condition}>
                    <p className={styles.question}>{question}</p>
                    {yesNo(
                      answers[condition] ?? null,
                      (v) => setAnswers({ ...answers, [condition]: v }),
                      question,
                    )}
                  </div>
                );
              })}

              {feedback && (
                <p
                  className={feedback.good ? `${styles.feedback} ${styles.good}` : styles.feedback}
                  aria-live="polite"
                >
                  {feedback.text}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {noteOpen ? (
        <label className={styles.note}>
          <span>
            {t('log.note.label')} <small>{t('log.note.hint')}</small>
          </span>
          <textarea
            value={note}
            maxLength={500}
            rows={2}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      ) : (
        <button type="button" className={styles.quiet} onClick={() => setNoteOpen(true)}>
          {t('log.note.add')}
        </button>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {t(`log.errors.${error}`)}
        </p>
      )}

      <button type="button" className={styles.save} onClick={() => !saving && void save()}>
        <Icon name="plusSpark" />
        {saving ? t('log.saving') : t('log.save')}
      </button>

      {moment && (
        <Celebration
          kind={moment.kind}
          kicker={momentKicker(moment.kind, month, t)}
          title={t(`log.moment.${moment.kind}Title` as 'log.moment.weekTitle')}
          text={moment.text}
          button={moment.kind === 'reached' ? t('log.moment.reachedButton') : undefined}
          onDone={() => navigate(paths.home, { state: { logged: day } })}
          style={colors}
        />
      )}
    </div>
  );
}

function momentKicker(kind: Exclude<Moment, null>, month: string, t: TFunction) {
  if (kind === 'reached') return t('log.moment.reachedKicker', { month });
  return t(kind === 'record' ? 'log.moment.recordKicker' : 'log.moment.weekKicker');
}
