import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { hasJourneyStarted, nextJourneyStart } from '@/domain/journeyStart';
import { useAppNow } from '@/shared/lib/clock';
import { Icon } from '@/shared/ui/Icon';
import { TextField } from '@/shared/ui/TextField';
import { CATEGORY_ICONS } from './categoryIcons';
import { defaultGoalText, localName } from './goalText';
import {
  chooseSkill,
  journeyKey,
  libraryKey,
  suggestSkill,
  useSetupJourney,
  isPickable,
  useSkillLibrary,
  type Library,
  type Skill,
} from './journeySetup';
import styles from './JourneySetup.module.css';

const OWN = 'own';

// "January", in the screen's language.
function monthName(date: string, language: string) {
  return new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
const NAME_MAX = 60;
const CHALLENGE_MAX = 120;

// Journey setup, step 1 of 3: the skill for the first month (mockup 4, issue #51).
// Decisions of 10.11:
// - Layout a: the 9 categories as tiles; a tile shows its skills as chips, and the chosen skill
//   opens a card with its suggested goal. On a computer the tiles and the card sit side by side.
// - The suggested goal is only a suggestion: a pencil lets the user word it her own way (saved as
//   the station's challenge). The skill and its category stay as they are.
// - No "light" label: each user decides what is easy for her.
// - "Your own challenge" saves a pending suggestion in her name, and she continues at once (rule 9).
export function ChooseSkillPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'he' ? 'he' : 'en';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
  // The month being set up has not begun (its goal is locked from its 1st).
  if (journey && hasJourneyStarted(journey.startsOn, appNow(), timeZone)) {
    return <Navigate to={paths.journey} replace />;
  }

  const startsOn = journey?.startsOn ?? nextJourneyStart(appNow(), timeZone);

  return (
    <SkillChooser
      key={journey?.station.skillId ?? 'none'}
      library={{
        ...library.data,
        // The library and her waiting suggestions, plus the skill already chosen, even if hidden since.
        skills: library.data.skills.filter(
          (skill) => isPickable(skill, userId) || skill.id === journey?.station.skillId,
        ),
      }}
      initialSkillId={journey?.station.skillId ?? null}
      initialChallenge={journey?.station.challenge ?? null}
      startsOn={startsOn}
      monthIndex={journey?.monthIndex ?? 1}
      language={language}
      onContinue={async (choice) => {
        let skillId = choice.skillId;
        if (!skillId) {
          // The same suggestion again (back from step 2) is reused, not added twice.
          const existing = library.data.skills.find(
            (skill) =>
              skill.status === 'pending' &&
              skill.category_id === choice.categoryId &&
              localName(skill, language) === choice.name,
          );
          skillId =
            existing?.id ??
            (await suggestSkill(userId!, choice.categoryId!, choice.name!, language));
        }
        await chooseSkill(userId!, journey, skillId, choice.challenge);
        await queryClient.invalidateQueries({ queryKey: journeyKey(userId) });
        await queryClient.invalidateQueries({ queryKey: libraryKey });
        void navigate(paths.journeySetupGoal);
      }}
      formatDate={(date) =>
        new Intl.DateTimeFormat(i18n.language, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(`${date}T00:00:00Z`))
      }
    />
  );
}

type Choice = {
  skillId: string | null;
  challenge: string | null;
  categoryId?: string;
  name?: string;
};

type SkillChooserProps = {
  library: Library;
  initialSkillId: string | null;
  initialChallenge: string | null;
  startsOn: string;
  monthIndex: number;
  language: 'he' | 'en';
  onContinue: (choice: Choice) => Promise<void>;
  formatDate: (date: string) => string;
};

function SkillChooser({
  library,
  initialSkillId,
  initialChallenge,
  startsOn,
  monthIndex,
  language,
  onContinue,
  formatDate,
}: SkillChooserProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const initialSkill = library.skills.find((skill) => skill.id === initialSkillId);
  const [open, setOpen] = useState<string | null>(initialSkill?.category_id ?? null);
  const [selected, setSelected] = useState<string | null>(initialSkillId);
  // The user's wording of the goal for the selected skill; null keeps the suggestion.
  const [challenge, setChallenge] = useState<string | null>(initialChallenge);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [ownName, setOwnName] = useState('');
  const [ownCategory, setOwnCategory] = useState<string | null>(null);
  const [error, setError] = useState<'chooseSkill' | 'ownName' | 'ownCategory' | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const skillsOf = (categoryId: string) =>
    library.skills
      .filter((skill) => skill.category_id === categoryId)
      .sort((a, b) => localName(a, language).localeCompare(localName(b, language), language));
  const openCategory = library.categories.find((category) => category.id === open);
  const chosen = library.skills.find((skill) => skill.id === selected);
  const suggestion = (skill: Skill) =>
    (language === 'he' ? skill.description_he : skill.description_en) ?? localName(skill, language);

  const pick = (id: string) => {
    if (id === selected) return;
    setSelected(id);
    setChallenge(id === initialSkillId ? initialChallenge : null);
    setEditing(false);
    setError(null);
  };

  const startEditing = () => {
    if (!chosen) return;
    setDraft(challenge ?? suggestion(chosen));
    setEditing(true);
  };

  const finishEditing = () => {
    if (!chosen) return;
    const text = draft.trim();
    setChallenge(text && text !== suggestion(chosen) ? text.slice(0, CHALLENGE_MAX) : null);
    setEditing(false);
  };

  const submit = async () => {
    if (saving) return;
    setFailed(false);
    if (!selected) return setError('chooseSkill');
    const name = ownName.trim();
    if (selected === OWN && !name) return setError('ownName');
    if (selected === OWN && !ownCategory) return setError('ownCategory');
    setError(null);
    setSaving(true);
    try {
      await onContinue(
        selected === OWN
          ? { skillId: null, challenge: null, categoryId: ownCategory!, name }
          : { skillId: selected, challenge },
      );
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <section className={styles.page}>
      <div className={styles.top}>
        <Link to={paths.home} className={styles.later}>
          {t('journeySetup.later')}
        </Link>
        <span className={styles.step}>{t('journeySetup.step', { step: 1, total: 3 })}</span>
      </div>
      <ol className={styles.dots} aria-hidden="true">
        <li className={styles.dotOn} />
        <li className={styles.dot} />
        <li className={styles.dot} />
      </ol>

      <header className={styles.header}>
        <h1 className={styles.title}>{t('journeySetup.skill.title')}</h1>
        <p className={styles.muted}>
          {monthIndex === 1
            ? t('journeySetup.skill.intro')
            : t('journeySetup.skill.introNext', { month: monthName(startsOn, language) })}
        </p>
        <p className={styles.start}>
          <Icon name="calendar" />
          {monthIndex === 1
            ? t('journeySetup.startsOn', { date: formatDate(startsOn) })
            : t('journeySetup.monthStartsOn', {
                month: monthName(startsOn, language),
                date: formatDate(startsOn),
              })}
        </p>
      </header>

      <div className={styles.columns}>
        <div className={styles.tiles} role="group" aria-label={t('journeySetup.skill.categories')}>
          {library.categories.map((category) => {
            const count = skillsOf(category.id).length;
            const hasChosen = chosen?.category_id === category.id;
            return (
              <button
                key={category.id}
                type="button"
                className={hasChosen ? `${styles.tile} ${styles.tileChosen}` : styles.tile}
                aria-pressed={open === category.id}
                onClick={() => setOpen(category.id)}
              >
                <span
                  className={styles.tileIcon}
                  style={{ background: `var(--grad-cat-${category.code})` }}
                >
                  <Icon name={CATEGORY_ICONS[category.code] ?? 'sparkle'} />
                </span>
                <span className={styles.tileName}>{localName(category, language)}</span>
                <span className={styles.tileCount}>{t('journeySetup.skill.count', { count })}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.side}>
          {openCategory ? (
            <fieldset className={styles.skillSet}>
              <legend className={styles.label}>{localName(openCategory, language)}</legend>
              <div className={styles.chips}>
                {skillsOf(openCategory.id).map((skill) => (
                  <label key={skill.id} className={styles.skillChip}>
                    <input
                      type="radio"
                      name="skill"
                      value={skill.id}
                      checked={selected === skill.id}
                      onChange={() => pick(skill.id)}
                    />
                    {localName(skill, language)}
                  </label>
                ))}
                <label className={`${styles.skillChip} ${styles.ownChip}`}>
                  <input
                    type="radio"
                    name="skill"
                    value={OWN}
                    checked={selected === OWN}
                    onChange={() => {
                      pick(OWN);
                      setOwnCategory((current) => current ?? openCategory.id);
                    }}
                  />
                  {t('journeySetup.skill.own')}
                </label>
              </div>
            </fieldset>
          ) : (
            <p className={styles.muted}>{t('journeySetup.skill.pickCategory')}</p>
          )}

          {chosen && (
            <div className={styles.detail} aria-live="polite">
              <div className={styles.detailTop}>
                <span className={styles.detailName}>{localName(chosen, language)}</span>
                <span className={styles.tag}>
                  {challenge
                    ? t('journeySetup.skill.yourWording')
                    : t('journeySetup.skill.suggested')}
                </span>
              </div>
              {editing ? (
                <div className={styles.goalLine}>
                  <TextField
                    label={t('journeySetup.skill.wording')}
                    value={draft}
                    maxLength={CHALLENGE_MAX}
                    autoFocus
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') finishEditing();
                      if (event.key === 'Escape') setEditing(false);
                    }}
                  />
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={t('journeySetup.skill.saveWording')}
                    onClick={finishEditing}
                  >
                    <Icon name="check" />
                  </button>
                </div>
              ) : (
                <div className={styles.goalLine}>
                  <span className={styles.goalText}>{challenge ?? suggestion(chosen)}</span>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={t('journeySetup.skill.editWording')}
                    onClick={startEditing}
                  >
                    <Icon name="pencil" />
                  </button>
                </div>
              )}
              <span className={styles.optionGoal}>
                {defaultGoalText(chosen, library.units, t, language)}
              </span>
              <span className={styles.hint}>{t('journeySetup.skill.nextStepHint')}</span>
            </div>
          )}

          {selected === OWN && (
            <div className={styles.detail}>
              <TextField
                label={t('journeySetup.skill.ownName')}
                value={ownName}
                maxLength={NAME_MAX}
                error={error === 'ownName' ? t('journeySetup.errors.ownName') : undefined}
                onChange={(event) => setOwnName(event.target.value)}
              />
              <div
                role="radiogroup"
                aria-label={t('journeySetup.skill.ownCategory')}
                aria-describedby={error === 'ownCategory' ? `${baseId}-own-category` : undefined}
              >
                <p className={styles.label} aria-hidden="true">
                  {t('journeySetup.skill.ownCategory')}
                </p>
                <div className={styles.chips}>
                  {library.categories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      role="radio"
                      aria-checked={ownCategory === category.id}
                      className={styles.chip}
                      onClick={() => {
                        setOwnCategory(category.id);
                        setError(null);
                      }}
                    >
                      {localName(category, language)}
                    </button>
                  ))}
                </div>
                {error === 'ownCategory' && (
                  <p id={`${baseId}-own-category`} className={styles.error}>
                    {t('journeySetup.errors.ownCategory')}
                  </p>
                )}
              </div>
              <span className={styles.hint}>{t('journeySetup.skill.ownHint')}</span>
            </div>
          )}

          {error === 'chooseSkill' && (
            <p role="alert" className={styles.error}>
              {t('journeySetup.errors.chooseSkill')}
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
