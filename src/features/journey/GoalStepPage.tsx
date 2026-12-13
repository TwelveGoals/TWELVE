import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { hasJourneyStarted } from '@/domain/journeyStart';
import { useAppNow } from '@/shared/lib/clock';
import { TextField } from '@/shared/ui/TextField';
import { goalSentence, localName } from './goalText';
import {
  checkGoal,
  journeyKey,
  saveGoal,
  useSetupJourney,
  useSkillLibrary,
  type ConditionCode,
  type GoalFields,
  type Library,
  type MetricType,
  type SetupJourney,
  type Skill,
} from './journeySetup';
import styles from './JourneySetup.module.css';

const METRICS: MetricType[] = [
  'time',
  'count',
  'duration',
  'distance',
  'score',
  'weight',
  'pace',
  'streak',
  'done',
];
const CONDITIONS: ConditionCode[] = ['one_go', 'no_mistakes', 'no_help', 'witness', 'audience'];
// Counted in whole numbers. The others (time, distance, weight...) may have decimals.
const WHOLE: MetricType[] = ['count', 'score', 'streak'];
const CHALLENGE_MAX = 120;
const AUDIENCE_DEFAULT = 20;
// Mockup 5: 5 sessions of 30 minutes. Ranges within the database limits (minutes from 5, 12.11).
const PLAN_DEFAULT = { sessions: 5, minutes: 30 };
const CHECK_DELAY_MS = 400;

type FieldError = 'metric' | 'target' | 'whole' | 'audience' | 'blocked';

// Journey setup, step 2 of 3: the measurable goal and the practice plan (mockup 5, issue #52).
// Decisions of 11.11:
// - Everything starts from the skill's defaults in the library, and everything can change: the
//   measure, the number, the unit, the conditions and the audience size (rule 2).
// - A blocked goal (repeat and block rules, #50) is checked while editing and explained under the
//   goal, with when it opens. "Continue" stays active and points to the explanation.
// - "Continue" saves the goal and the plan into the first station, then step 3 confirms it.
export function GoalStepPage() {
  const { t } = useTranslation();
  const appNow = useAppNow();
  const { data: session } = useSession();
  const userId = session?.user.id;
  const library = useSkillLibrary(userId);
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
  const skill = library.data.skills.find((s) => s.id === journey?.station.skillId);
  if (!journey || !skill) return <Navigate to={paths.journeySetup} replace />;
  if (hasJourneyStarted(journey.startsOn, appNow(), timeZone)) {
    return <Navigate to={paths.journey} replace />;
  }

  return <GoalForm key={skill.id} journey={journey} skill={skill} library={library.data} />;
}

function initialGoal(journey: SetupJourney, skill: Skill, library: Library): GoalFields {
  const saved = journey.station;
  if (saved.metricType) return { ...saved };
  const metric = (skill.default_metric_type as MetricType | null) ?? null;
  return {
    metricType: metric,
    target: metric && metric !== 'done' ? skill.default_target : null,
    unitId:
      skill.default_unit_id ?? library.units.find((u) => u.metric_type === metric)?.id ?? null,
    conditions: [],
    audienceSize: null,
    sessionsPerWeek: saved.sessionsPerWeek ?? PLAN_DEFAULT.sessions,
    minutesPerSession: saved.minutesPerSession ?? PLAN_DEFAULT.minutes,
  };
}

function findError(goal: GoalFields): FieldError | null {
  if (!goal.metricType) return 'metric';
  if (goal.metricType !== 'done') {
    if (!goal.target || goal.target <= 0) return 'target';
    if (WHOLE.includes(goal.metricType) && !Number.isInteger(goal.target)) return 'whole';
  }
  if (goal.conditions.includes('audience') && (!goal.audienceSize || goal.audienceSize < 2)) {
    return 'audience';
  }
  return null;
}

// Waits until the value stops changing for a moment.
function useSettled<T>(value: T) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

type GoalFormProps = { journey: SetupJourney; skill: Skill; library: Library };

function GoalForm({ journey, skill, library }: GoalFormProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: session } = useSession();
  const baseId = useId();
  const blockRef = useRef<HTMLDivElement>(null);
  const suggestion =
    (language === 'he' ? skill.description_he : skill.description_en) ?? localName(skill, language);
  const [challenge, setChallenge] = useState(journey.station.challenge ?? suggestion);
  const [goal, setGoal] = useState<GoalFields>(() => initialGoal(journey, skill, library));
  const [error, setError] = useState<FieldError | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const units = library.units.filter((u) => u.metric_type === goal.metricType);
  const unit = units.find((u) => u.id === goal.unitId);
  const update = (changes: Partial<GoalFields>) => {
    setGoal((current) => ({ ...current, ...changes }));
    setError(null);
  };

  // The repeat and block check (#50), once typing stops and the goal is complete.
  const settled = useSettled(goal);
  const checkable = settled === goal && !findError(goal);
  const availability = useQuery({
    queryKey: ['goal-availability', journey.station.id, skill.id, settled],
    enabled: checkable,
    staleTime: 30_000,
    retry: false,
    queryFn: () => checkGoal(journey.station.id, skill.id, settled),
  });
  const block = checkable && availability.data?.allowed === false ? availability.data : null;

  const monthName = (date: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));
  const startDate = new Date(`${journey.startsOn}T00:00:00Z`);
  const daysInMonth = new Date(
    Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const hours =
    Math.round(
      (((goal.sessionsPerWeek ?? 0) * (goal.minutesPerSession ?? 0) * daysInMonth) / 7 / 60) * 2,
    ) / 2;

  const chooseMetric = (metric: MetricType) => {
    if (metric === goal.metricType) return;
    const fromSkill = metric === skill.default_metric_type;
    update({
      metricType: metric,
      target: metric === 'done' ? null : fromSkill ? skill.default_target : null,
      unitId:
        metric === 'done'
          ? null
          : fromSkill && skill.default_unit_id
            ? skill.default_unit_id
            : (library.units.find((u) => u.metric_type === metric)?.id ?? null),
    });
  };

  const toggleCondition = (code: ConditionCode) => {
    const on = goal.conditions.includes(code);
    update({
      conditions: on ? goal.conditions.filter((c) => c !== code) : [...goal.conditions, code],
      ...(code === 'audience' ? { audienceSize: on ? null : AUDIENCE_DEFAULT } : {}),
    });
  };

  const submit = async () => {
    if (saving || !session) return;
    setFailed(false);
    const problem = findError(goal);
    if (problem) return setError(problem);
    if (block) {
      setError('blocked');
      blockRef.current?.focus();
      return;
    }
    setSaving(true);
    const text = challenge.trim().slice(0, CHALLENGE_MAX);
    try {
      await saveGoal(journey.station.id, text && text !== suggestion ? text : null, goal);
      await queryClient.invalidateQueries({ queryKey: journeyKey(session.user.id) });
      void navigate(paths.journeySetupConfirm);
    } catch (cause) {
      // 23514: blocked since the last check (repeat and block rules).
      if ((cause as { code?: string }).code === '23514') {
        await availability.refetch();
        setError('blocked');
      } else {
        setFailed(true);
      }
      setSaving(false);
    }
  };

  const errorText =
    error && error !== 'blocked'
      ? t(`journeySetup.goal.errors.${error}` as 'journeySetup.goal.errors.target')
      : undefined;

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <Link to={paths.journeySetup} className={styles.later}>
          {t('journeySetup.back')}
        </Link>
        <span className={styles.step}>{t('journeySetup.step', { step: 2, total: 3 })}</span>
      </div>
      <ol className={styles.dots} aria-hidden="true">
        <li className={styles.dot} />
        <li className={styles.dotOn} />
        <li className={styles.dot} />
      </ol>

      <header className={styles.header}>
        <h1 className={styles.title}>{t('journeySetup.goal.title')}</h1>
        <p className={styles.muted}>
          {journey.monthIndex === 1
            ? t('journeySetup.goal.intro')
            : t('journeySetup.goal.introNext', {
                month: new Intl.DateTimeFormat(i18n.language, {
                  month: 'long',
                  timeZone: 'UTC',
                }).format(startDate),
              })}
        </p>
        {/* Rule 5: after a reached goal, a harder one (decision of 6.12, #94). */}
        {journey.raiseBar && <p className={styles.raiseBar}>{t('journeySetup.goal.raiseBar')}</p>}
      </header>

      <div className={styles.columns}>
        <div className={styles.side}>
          <TextField
            label={t('journeySetup.goal.challenge')}
            value={challenge}
            maxLength={CHALLENGE_MAX}
            onChange={(event) => setChallenge(event.target.value)}
          />

          <div role="radiogroup" aria-labelledby={`${baseId}-measure`}>
            <p id={`${baseId}-measure`} className={styles.label}>
              {t('journeySetup.goal.measure')}
            </p>
            <div className={styles.chips}>
              {METRICS.map((metric) => (
                <button
                  key={metric}
                  type="button"
                  role="radio"
                  aria-checked={goal.metricType === metric}
                  className={styles.choiceChip}
                  onClick={() => chooseMetric(metric)}
                >
                  {t(`goal.metrics.${metric}` as 'goal.metrics.time')}
                </button>
              ))}
            </div>
            {error === 'metric' && <p className={styles.error}>{errorText}</p>}
          </div>

          {goal.metricType && goal.metricType !== 'done' && (
            <div className={styles.targetRow}>
              <TextField
                label={
                  unit?.lower_is_harder
                    ? t('journeySetup.goal.under')
                    : t('journeySetup.goal.atLeast')
                }
                type="number"
                inputMode={WHOLE.includes(goal.metricType) ? 'numeric' : 'decimal'}
                min={0}
                step={WHOLE.includes(goal.metricType) ? 1 : 'any'}
                dir="ltr"
                value={goal.target ?? ''}
                error={error === 'target' || error === 'whole' ? errorText : undefined}
                onChange={(event) =>
                  update({ target: event.target.value === '' ? null : Number(event.target.value) })
                }
              />
              {/* Chips like the measure, instead of the system's select (#91). */}
              <div role="radiogroup" aria-labelledby={`${baseId}-unit`}>
                <p id={`${baseId}-unit`} className={styles.label}>
                  {t('journeySetup.goal.unit')}
                </p>
                <div className={styles.chips}>
                  {units.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      role="radio"
                      aria-checked={goal.unitId === u.id}
                      className={styles.choiceChip}
                      onClick={() => update({ unitId: u.id })}
                    >
                      {language === 'he' ? u.name_he : u.name_en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div role="group" aria-labelledby={`${baseId}-conditions`}>
            <p id={`${baseId}-conditions`} className={styles.label}>
              {t('journeySetup.goal.conditions')}
            </p>
            <div className={styles.chips}>
              {CONDITIONS.map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={goal.conditions.includes(code)}
                  className={styles.choiceChip}
                  onClick={() => toggleCondition(code)}
                >
                  {t(`goal.conditions.${code}` as 'goal.conditions.one_go')}
                </button>
              ))}
            </div>
          </div>

          {goal.conditions.includes('audience') && (
            <TextField
              label={t('journeySetup.goal.audienceSize')}
              type="number"
              inputMode="numeric"
              min={2}
              dir="ltr"
              value={goal.audienceSize ?? ''}
              error={error === 'audience' ? errorText : undefined}
              onChange={(event) =>
                update({
                  audienceSize: event.target.value === '' ? null : Number(event.target.value),
                })
              }
            />
          )}
        </div>

        <div className={styles.side}>
          <div className={styles.preview} aria-live="polite">
            <span className={styles.previewLabel}>{t('journeySetup.goal.preview')}</span>
            <span className={styles.previewText}>
              {goalSentence(challenge.trim() || suggestion, goal, library.units, t, language)}
            </span>
          </div>
          <p className={styles.hint}>{t('journeySetup.goal.levelHint')}</p>

          {block && (
            <div ref={blockRef} tabIndex={-1} role="status" className={styles.block}>
              <span className={styles.blockTitle}>{t('journeySetup.goal.blocked.title')}</span>
              <span>
                {block.reason === 'in_progress'
                  ? t('journeySetup.goal.blocked.in_progress')
                  : t(
                      `journeySetup.goal.blocked.${block.reason}` as 'journeySetup.goal.blocked.reached',
                      {
                        month: monthName(block.opens_on ?? journey.startsOn),
                      },
                    )}
              </span>
              <span className={styles.hint}>{t('journeySetup.goal.blocked.fix')}</span>
            </div>
          )}

          <div className={styles.detail}>
            <span className={styles.detailName}>{t('journeySetup.goal.plan')}</span>
            <div className={styles.slider}>
              <label htmlFor={`${baseId}-sessions`}>{t('journeySetup.goal.sessions')}</label>
              <span className="num">{goal.sessionsPerWeek}</span>
              <input
                id={`${baseId}-sessions`}
                type="range"
                min={1}
                max={7}
                step={1}
                value={goal.sessionsPerWeek ?? PLAN_DEFAULT.sessions}
                onChange={(event) => update({ sessionsPerWeek: Number(event.target.value) })}
              />
            </div>
            <div className={styles.slider}>
              <label htmlFor={`${baseId}-minutes`}>{t('journeySetup.goal.minutes')}</label>
              <span className="num">{goal.minutesPerSession}</span>
              <input
                id={`${baseId}-minutes`}
                type="range"
                min={5}
                max={90}
                step={5}
                value={goal.minutesPerSession ?? PLAN_DEFAULT.minutes}
                onChange={(event) => update({ minutesPerSession: Number(event.target.value) })}
              />
            </div>
            <span className={styles.hint}>
              {t('journeySetup.goal.hours', {
                hours: new Intl.NumberFormat(i18n.language).format(hours),
                month: monthName(journey.startsOn),
              })}
            </span>
          </div>

          {error === 'blocked' && (
            <p role="alert" className={styles.error}>
              {t('journeySetup.goal.errors.blocked')}
            </p>
          )}
          {failed && (
            <p role="alert" className={styles.alert}>
              {t('auth.errors.generic')}
            </p>
          )}
          <button
            type="button"
            className={styles.primary}
            aria-busy={saving || undefined}
            onClick={() => void submit()}
          >
            {t('journeySetup.continue')}
          </button>
        </div>
      </div>
    </section>
  );
}
