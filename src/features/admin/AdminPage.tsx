import { type CSSProperties, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { CATEGORY_ICONS } from '@/features/journey/categoryIcons';
import { Icon } from '@/shared/ui/Icon';
import { PageHeader } from '@/shared/ui/PageHeader';
import {
  type AdminData,
  type AdminFeedback,
  type AdminSkill,
  METRICS,
  type Metric,
  type Missing,
  missingForPublish,
  queueOf,
  useAdminData,
  useIsAdmin,
  useMarkFeedback,
  useSkillAction,
} from './admin';
import styles from './AdminPage.module.css';

// The admin screen (#123, decisions of 18.12, Miri and Odelya, option C of a demo): the
// suggestions come as a queue, one card at a time; feedback beside it; the whole library below.
// Desktop: two columns, the feedback column sticky with its own scroll, so neither ends in a hole.
export function AdminPage() {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const isAdmin = useIsAdmin(session);
  const data = useAdminData(isAdmin.data === true);

  if (isAdmin.isPending) return null;
  if (!isAdmin.data) return <Navigate to={paths.settings} replace />;

  const back = (
    <Link to={paths.settings} className={styles.back}>
      {t('admin.back')}
    </Link>
  );

  return (
    <div className={styles.page} data-layout="wide">
      <PageHeader title={t('admin.title')} actions={back} />
      {data.isPending && <p className={styles.muted}>{t('admin.loading')}</p>}
      {data.isError && (
        <p className={styles.card} role="alert">
          {t('admin.failed')}
        </p>
      )}
      {data.data && <AdminBoard data={data.data} />}
    </div>
  );
}

function AdminBoard({ data }: { data: AdminData }) {
  const { t } = useTranslation();
  const [later, setLater] = useState<string[]>([]);
  const queue = queueOf(data.skills, later);
  const newFeedback = data.feedback.filter((f) => !f.handledAt).length;
  const library = data.skills.filter((s) => s.status === 'published' || s.status === 'hidden');

  return (
    <div className={styles.board}>
      <div className={styles.counts}>
        <Count value={queue.length} label={t('admin.counts.suggestions')} tone="gold" />
        <Count value={newFeedback} label={t('admin.counts.feedback')} tone="brand" />
        <Count
          value={library.filter((s) => s.status === 'published').length}
          label={t('admin.counts.library')}
          tone="sea"
        />
      </div>
      <Queue
        data={data}
        queue={queue}
        onLater={(id) => setLater((list) => [...list.filter((x) => x !== id), id])}
      />
      <FeedbackList feedback={data.feedback} />
      <Library data={data} skills={library} />
    </div>
  );
}

function Count({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <div className={styles.count} data-tone={tone}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

// The queue: the first waiting suggestion on top of a small stack.
function Queue({
  data,
  queue,
  onLater,
}: {
  data: AdminData;
  queue: AdminSkill[];
  onLater: (id: string) => void;
}) {
  const { t } = useTranslation();
  const current = queue[0];

  return (
    <section className={`${styles.section} ${styles.queueArea}`} aria-labelledby="queue-title">
      <h2 id="queue-title" className={styles.sectionTitle}>
        {t('admin.queue.title')}
      </h2>
      {current ? (
        <div className={styles.stack} data-depth={Math.min(queue.length, 3)}>
          <div className={`${styles.card} ${styles.top}`}>
            {queue.length > 1 && (
              <p className={styles.progress}>
                {t('admin.queue.position', { count: queue.length })}
              </p>
            )}
            <SkillEditor
              key={current.id}
              data={data}
              skill={current}
              mode="suggestion"
              onLater={() => onLater(current.id)}
            />
          </div>
        </div>
      ) : (
        <div className={`${styles.card} ${styles.allDone}`}>
          <span className={styles.doneIcon} aria-hidden="true">
            <Icon name="check" />
          </span>
          <div>
            <p className={styles.doneTitle}>{t('admin.queue.doneTitle')}</p>
            <p className={styles.muted}>{t('admin.queue.doneText')}</p>
          </div>
        </div>
      )}
    </section>
  );
}

const FIELDS = [
  ['nameHe', 60, 'he'],
  ['nameEn', 60, 'en'],
  ['descriptionHe', 200, 'he'],
  ['descriptionEn', 200, 'en'],
] as const;

// One skill's fields and actions: a suggestion in the queue, or a library skill.
function SkillEditor({
  data,
  skill: initial,
  mode,
  onLater,
  onDone,
}: {
  data: AdminData;
  skill: AdminSkill;
  mode: 'suggestion' | 'library';
  onLater?: () => void;
  onDone?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [skill, setSkill] = useState(initial);
  const [merging, setMerging] = useState(false);
  const [mergeInto, setMergeInto] = useState('');
  const [problem, setProblem] = useState<Missing[] | 'failed' | 'chooseMerge' | null>(null);
  const [saved, setSaved] = useState(false);
  const action = useSkillAction();
  const he = i18n.language === 'he';
  const set = (patch: Partial<AdminSkill>) => {
    setSkill((s) => ({ ...s, ...patch }));
    setProblem(null);
    setSaved(false);
  };
  const missing = missingForPublish(skill);
  const units = data.units.filter((u) => u.metric_type === skill.metric);
  const category = data.categories.find((c) => c.id === skill.categoryId);
  const name = (he ? skill.nameHe : skill.nameEn) || skill.nameHe || skill.nameEn;

  const run = (work: Parameters<typeof action.mutate>[0], after?: () => void) => {
    setProblem(null);
    action.mutate(work, {
      onSuccess: () => {
        setSaved(true);
        after?.();
      },
      onError: () => setProblem('failed'),
    });
  };

  const publish = () => {
    if (missing.length) {
      setProblem(missing);
      return;
    }
    run({ kind: skill.status === 'hidden' ? 'show' : 'publish', skill }, onDone);
  };

  const merge = () => {
    if (!mergeInto) {
      setProblem('chooseMerge');
      return;
    }
    run({ kind: 'merge', skill, into: mergeInto });
  };

  const targets = useMemo(
    () =>
      data.skills
        .filter((s) => s.status === 'published' && s.id !== skill.id)
        .sort(
          (a, b) =>
            Number(b.categoryId === skill.categoryId) - Number(a.categoryId === skill.categoryId) ||
            (he ? a.nameHe : a.nameEn).localeCompare(he ? b.nameHe : b.nameEn, i18n.language),
        ),
    [data.skills, skill.id, skill.categoryId, he, i18n.language],
  );

  const flagged = Array.isArray(problem) ? problem : [];

  return (
    <div className={styles.editor}>
      <div className={styles.skillHead}>
        <span
          className={styles.catIcon}
          style={{ background: `var(--grad-cat-${category?.code ?? 'habits'})` } as CSSProperties}
          aria-hidden="true"
        >
          <Icon name={CATEGORY_ICONS[category?.code ?? ''] ?? 'sparkle'} />
        </span>
        <div>
          <p className={styles.skillName}>{name}</p>
          <p className={styles.muted}>
            {mode === 'suggestion'
              ? t('admin.queue.suggested', {
                  date: new Intl.DateTimeFormat(i18n.language, {
                    day: 'numeric',
                    month: 'long',
                  }).format(new Date(skill.createdAt)),
                })
              : skill.status === 'hidden'
                ? t('admin.library.hiddenNote')
                : t('admin.library.publishedNote')}
          </p>
        </div>
      </div>

      <div className={styles.fields}>
        {FIELDS.map(([field, max, lang]) => {
          const empty = !skill[field].trim();
          return (
            <label
              key={field}
              className={styles.field}
              data-missing={empty || undefined}
              data-flagged={flagged.includes(field) || undefined}
            >
              <span className={styles.label}>
                {t(`admin.fields.${field}`)}
                {empty && <span className={styles.missingTag}>{t('admin.fields.missing')}</span>}
              </span>
              {field.startsWith('description') ? (
                <textarea
                  className={styles.input}
                  rows={2}
                  dir={lang === 'he' ? 'rtl' : 'ltr'}
                  lang={lang}
                  maxLength={max}
                  value={skill[field]}
                  onChange={(e) => set({ [field]: e.target.value })}
                />
              ) : (
                <input
                  className={styles.input}
                  dir={lang === 'he' ? 'rtl' : 'ltr'}
                  lang={lang}
                  maxLength={max}
                  value={skill[field]}
                  onChange={(e) => set({ [field]: e.target.value })}
                />
              )}
            </label>
          );
        })}
      </div>

      <div className={styles.goalRow} data-flagged={flagged.includes('goal') || undefined}>
        <label className={styles.field}>
          <span className={styles.label}>{t('admin.fields.category')}</span>
          <select
            className={styles.input}
            value={skill.categoryId}
            onChange={(e) => set({ categoryId: e.target.value })}
          >
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {he ? c.name_he : c.name_en}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span className={styles.label}>
            {t('admin.fields.metric')}
            {!skill.metric && (
              <span className={styles.missingTag}>{t('admin.fields.missing')}</span>
            )}
          </span>
          <select
            className={styles.input}
            value={skill.metric ?? ''}
            onChange={(e) => {
              const metric = (e.target.value || null) as Metric | null;
              set({
                metric,
                unitId: data.units.find((u) => u.metric_type === metric)?.id ?? null,
                target: metric === 'done' ? null : skill.target,
              });
            }}
          >
            <option value="">{t('admin.fields.choose')}</option>
            {METRICS.map((m) => (
              <option key={m} value={m}>
                {t(`goal.metrics.${m}`)}
              </option>
            ))}
          </select>
        </label>
        {skill.metric && skill.metric !== 'done' && (
          <>
            <label className={styles.field}>
              <span className={styles.label}>{t('admin.fields.target')}</span>
              <input
                className={styles.input}
                type="number"
                inputMode="decimal"
                min={0}
                value={skill.target ?? ''}
                onChange={(e) => set({ target: e.target.value ? Number(e.target.value) : null })}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>{t('admin.fields.unit')}</span>
              <select
                className={styles.input}
                value={skill.unitId ?? ''}
                onChange={(e) => set({ unitId: e.target.value || null })}
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {he ? u.name_he : u.name_en}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>

      <label className={styles.check}>
        <input
          type="checkbox"
          checked={skill.isLight}
          onChange={(e) => set({ isLight: e.target.checked })}
        />
        <span>
          <b>{t('admin.fields.light')}</b>
          <span className={styles.muted}>{t('admin.fields.lightHint')}</span>
        </span>
      </label>

      {merging && (
        <div className={styles.merge}>
          <label className={styles.field} htmlFor={`${id}-merge`}>
            <span className={styles.label}>{t('admin.queue.mergeWith')}</span>
          </label>
          <select
            id={`${id}-merge`}
            className={styles.input}
            value={mergeInto}
            onChange={(e) => {
              setMergeInto(e.target.value);
              setProblem(null);
            }}
          >
            <option value="">{t('admin.fields.choose')}</option>
            {targets.map((s) => (
              <option key={s.id} value={s.id}>
                {(he ? s.nameHe : s.nameEn) || s.nameHe || s.nameEn}
              </option>
            ))}
          </select>
          <p className={styles.muted}>{t('admin.queue.mergeNote')}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={merge}>
              {t('admin.queue.mergeConfirm')}
            </button>
            <button type="button" className={styles.secondary} onClick={() => setMerging(false)}>
              {t('admin.cancel')}
            </button>
          </div>
        </div>
      )}

      {problem && (
        <p className={styles.problem} role="alert">
          {problem === 'failed'
            ? t('admin.failedSave')
            : problem === 'chooseMerge'
              ? t('admin.queue.chooseMerge')
              : t('admin.missing', {
                  list: problem.map((m) => t(`admin.fields.${m}`)).join(', '),
                })}
        </p>
      )}

      {!merging && (
        <div className={styles.actions}>
          {mode === 'suggestion' ? (
            <>
              <button type="button" className={styles.primary} onClick={publish}>
                {t('admin.queue.publish')}
              </button>
              <button type="button" className={styles.secondary} onClick={() => setMerging(true)}>
                {t('admin.queue.merge')}
              </button>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => run({ kind: 'reject', skill })}
              >
                {t('admin.queue.reject')}
              </button>
              <button type="button" className={styles.ghost} onClick={onLater}>
                {t('admin.queue.later')}
              </button>
            </>
          ) : (
            <>
              {skill.status === 'hidden' ? (
                <button type="button" className={styles.primary} onClick={publish}>
                  {t('admin.library.show')}
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.primary}
                  onClick={() =>
                    missing.length ? setProblem(missing) : run({ kind: 'save', skill })
                  }
                >
                  {t('admin.library.save')}
                </button>
              )}
              {skill.status === 'published' && (
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => run({ kind: 'hide', skill }, onDone)}
                >
                  {t('admin.library.hide')}
                </button>
              )}
              <button type="button" className={styles.ghost} onClick={onDone}>
                {t('admin.library.close')}
              </button>
            </>
          )}
          {saved && mode === 'library' && (
            <span className={styles.saved} role="status">
              <Icon name="check" />
              {t('admin.saved')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// The whole library: search, then one row per skill; a row opens its editor in place.
function Library({ data, skills }: { data: AdminData; skills: AdminSkill[] }) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const he = i18n.language === 'he';
  const q = query.trim().toLowerCase();
  const shown = skills
    .filter(
      (s) =>
        !q ||
        s.nameHe.toLowerCase().includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        (s.code ?? '').includes(q),
    )
    .sort((a, b) =>
      ((he ? a.nameHe : a.nameEn) || '').localeCompare(
        (he ? b.nameHe : b.nameEn) || '',
        i18n.language,
      ),
    );

  return (
    <section className={`${styles.section} ${styles.libraryArea}`} aria-labelledby="library-title">
      <div className={styles.sectionHead}>
        <h2 id="library-title" className={styles.sectionTitle}>
          {t('admin.library.title')}
        </h2>
        <input
          className={`${styles.input} ${styles.search}`}
          type="search"
          placeholder={t('admin.library.search')}
          aria-label={t('admin.library.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <ul className={styles.libraryList}>
        {shown.map((s) => {
          const category = data.categories.find((c) => c.id === s.categoryId);
          return (
            <li key={s.id} className={styles.libraryItem} data-open={open === s.id || undefined}>
              {open === s.id ? (
                <div className={styles.card}>
                  <SkillEditor data={data} skill={s} mode="library" onDone={() => setOpen(null)} />
                </div>
              ) : (
                <button type="button" className={styles.row} onClick={() => setOpen(s.id)}>
                  <span
                    className={styles.catIcon}
                    style={{ background: `var(--grad-cat-${category?.code ?? 'habits'})` }}
                    aria-hidden="true"
                  >
                    <Icon name={CATEGORY_ICONS[category?.code ?? ''] ?? 'sparkle'} />
                  </span>
                  <span className={styles.rowText}>
                    <b>{(he ? s.nameHe : s.nameEn) || s.nameHe || s.nameEn}</b>
                    <span className={styles.muted}>
                      {category ? (he ? category.name_he : category.name_en) : ''}
                    </span>
                  </span>
                  {s.isLight && <span className={styles.tag}>{t('admin.library.light')}</span>}
                  {s.status === 'hidden' && (
                    <span className={styles.tag} data-tone="gold">
                      {t('admin.library.hidden')}
                    </span>
                  )}
                  <Icon name="pencil" className={styles.rowIcon} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className={styles.muted}>{t('admin.library.none')}</p>}
    </section>
  );
}

const KINDS = ['all', 'bug', 'idea', 'other'] as const;

function FeedbackList({ feedback }: { feedback: AdminFeedback[] }) {
  const { t, i18n } = useTranslation();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
  const [showHandled, setShowHandled] = useState(false);
  const mark = useMarkFeedback();
  const ofKind = feedback.filter((f) => kind === 'all' || f.kind === kind);
  const shown = ofKind.filter((f) => showHandled || !f.handledAt);
  const handled = ofKind.filter((f) => f.handledAt).length;
  const when = (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' }).format(
      new Date(iso),
    );

  return (
    <section
      className={`${styles.section} ${styles.feedbackArea}`}
      aria-labelledby="feedback-title"
    >
      <h2 id="feedback-title" className={styles.sectionTitle}>
        {t('admin.feedback.title')}
      </h2>
      <div className={`${styles.card} ${styles.feedback}`}>
        <div className={styles.chips} role="group" aria-label={t('admin.feedback.filter')}>
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className={styles.chip}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {t(`admin.feedback.kinds.${k}`)}
            </button>
          ))}
        </div>
        <ul className={styles.feedbackList}>
          {shown.map((f) => (
            <li key={f.id} className={styles.note} data-handled={f.handledAt ? true : undefined}>
              <span className={styles.kind} data-kind={f.kind}>
                {t(`admin.feedback.kinds.${f.kind}`)}
              </span>
              <div className={styles.noteText}>
                <p dir="auto">{f.message}</p>
                <p className={styles.muted}>
                  {f.route && <bdi dir="ltr">{f.route}</bdi>}
                  {f.route && ' · '}
                  {f.language === 'he' ? 'עברית' : 'English'} · {when(f.createdAt)}
                </p>
              </div>
              <button
                type="button"
                className={styles.handle}
                aria-pressed={Boolean(f.handledAt)}
                onClick={() => mark.mutate({ id: f.id, handled: !f.handledAt })}
              >
                {f.handledAt ? <Icon name="check" /> : null}
                {f.handledAt ? t('admin.feedback.handled') : t('admin.feedback.markHandled')}
              </button>
            </li>
          ))}
        </ul>
        {shown.length === 0 && (
          <div className={styles.allDone}>
            <span className={styles.doneIcon} aria-hidden="true">
              <Icon name="check" />
            </span>
            <p className={styles.muted}>{t('admin.feedback.none')}</p>
          </div>
        )}
        {handled > 0 && (
          <button
            type="button"
            className={styles.ghost}
            onClick={() => setShowHandled((v) => !v)}
            aria-pressed={showHandled}
          >
            {showHandled
              ? t('admin.feedback.hideHandled')
              : t('admin.feedback.showHandled', { count: handled })}
          </button>
        )}
      </div>
    </section>
  );
}
