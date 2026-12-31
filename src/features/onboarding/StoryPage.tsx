import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { useAppNow } from '@/shared/lib/clock';
import { prefersReducedMotion } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/Icon';
import { Typewriter } from '@/shared/ui/Typewriter';
import { markStorySeen, onboardingKey, useOnboarding, type OnboardingStatus } from './onboarding';
import { STORY_MONTHS, storyMonthDate } from './storyMonths';
import styles from './StoryPage.module.css';

// The pause after a month's text is typed, before the next month lights up.
// Same as --dur-story-step in the design tokens.
const STEP_MS = 1200;
const TOTAL = STORY_MONTHS.length;

// The animated story of one person's year of 12 skills (DECISIONS.md section 5, #33), without his
// name until he agrees (#41).
// Everything follows the reader: the opening types itself out first, then the stations light up
// one by one once they are in view, each after its month's text is typed. Tapping a station
// reveals it and every month before it, so the story stays in order. The ending types out and only
// then "continue" appears. A quiet "Skip" at the top goes straight to the ending (Miri and Odelya,
// 29.11, #103). Reduced motion shows everything at once. The look is a
// first version: an illustrated animation can replace the stations without changing this logic.
export function StoryPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { data: onboarding } = useOnboarding(session);
  const navigate = useNavigate();
  const appNow = useAppNow();
  const [reducedMotion] = useState(prefersReducedMotion);
  const [revealed, setRevealed] = useState(reducedMotion ? TOTAL : 0);
  const [titleTyped, setTitleTyped] = useState(false);
  const [introTyped, setIntroTyped] = useState(false);
  // Without IntersectionObserver (old browsers) the stations count as in view.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');
  // The month whose text finished typing (-1: the opening line before the first month).
  const [captionTyped, setCaptionTyped] = useState<number | null>(null);
  const [endingReady, setEndingReady] = useState(false);
  const [endingTyped, setEndingTyped] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  // Skipped: everything shown at once, the ending and "continue" included.
  const [skipped, setSkipped] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const stationsRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const node = stationsRef.current;
    if (inView || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setInView(true);
      },
      { threshold: 0.6 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView]);

  const started = introTyped && inView;
  const done = revealed === TOTAL;
  const reached = STORY_MONTHS.slice(0, revealed).filter((month) => month.achieved).length;
  const shown = selected ?? revealed - 1;

  useEffect(() => {
    if (!started || done || captionTyped !== shown) return;
    const timer = setTimeout(() => {
      setRevealed((count) => Math.min(count + 1, TOTAL));
      setSelected(null);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [started, done, captionTyped, shown]);

  // The ending waits for the last month's text, and the same reading pause.
  useEffect(() => {
    if (!done || endingReady || captionTyped !== shown) return;
    const timer = setTimeout(() => setEndingReady(true), reducedMotion ? 0 : STEP_MS);
    return () => clearTimeout(timer);
  }, [done, endingReady, captionTyped, shown, reducedMotion]);
  const monthName = (index: number, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, options).format(storyMonthDate(index));

  const reveal = (index: number) => {
    setRevealed((count) => Math.max(count, index + 1));
    setSelected(index);
  };

  const finish = async () => {
    if (!session || saving) return;
    // Home, where the guards send the user on to the next onboarding step if there is one.
    // Watching the story again saves nothing.
    if (onboarding?.storySeen) {
      void navigate(paths.home);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await markStorySeen(session.user.id, appNow());
      queryClient.setQueryData<OnboardingStatus>(
        onboardingKey(session.user.id),
        (status) => status && { ...status, storySeen: true },
      );
      void navigate(paths.home);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <section className={styles.story} data-motion="own">
      {!(endingReady && endingTyped) && (
        <button
          type="button"
          className={styles.skip}
          onClick={() => {
            setSkipped(true);
            setInView(true);
            setRevealed(TOTAL);
            setSelected(null);
            setEndingReady(true);
            setEndingTyped(true);
          }}
        >
          {t('story.skip')}
        </button>
      )}
      <header className={styles.intro}>
        <p className={styles.kicker}>{t('story.kicker')}</p>
        <Typewriter
          key={`title-${i18n.language}-${skipped}`}
          instant={skipped}
          as="h1"
          className={styles.title}
          text={t('story.title')}
          onDone={() => setTitleTyped(true)}
        />
        <Typewriter
          key={`intro-${i18n.language}-${skipped}`}
          instant={skipped}
          as="p"
          className={styles.lead}
          text={t('story.intro')}
          start={titleTyped}
          onDone={() => setIntroTyped(true)}
        />
      </header>

      <div className={styles.card}>
        <div className={styles.cardTop}>
          <h2 className={styles.cardTitle}>{t('story.stations')}</h2>
          <span className={styles.score}>
            <bdi className={styles.number}>{t('story.score', { reached, total: TOTAL })}</bdi>
          </span>
        </div>
        <ol ref={stationsRef} className={styles.stations}>
          {STORY_MONTHS.map((month, index) => {
            const lit = index < revealed;
            const state = !lit ? styles.hidden : month.achieved ? styles.achieved : styles.missed;
            const longMonth = monthName(index, { month: 'long', year: 'numeric' });
            // Lit, the dot shows only an icon, so the label names it. Hidden, it shows its number:
            // the name starts with that number, then what the button does (WCAG 2.5.3).
            const label = lit
              ? t('story.stationLabel', {
                  month: longMonth,
                  challenge: t(`story.months.${month.key}`),
                  result: month.achieved ? t('story.achieved') : t('story.notAchieved'),
                })
              : undefined;
            return (
              <li key={month.key} className={styles.station}>
                <button
                  type="button"
                  className={`${styles.dot} ${state}`}
                  aria-label={label}
                  aria-current={lit && index === shown ? 'step' : undefined}
                  onClick={() => reveal(index)}
                >
                  {lit ? (
                    <Icon name={month.achieved ? 'check' : 'x'} />
                  ) : (
                    <>
                      <span className={styles.number}>{index + 1}</span>
                      <span className={styles.srOnly}>
                        . {t('story.reveal', { month: longMonth })}
                      </span>
                    </>
                  )}
                </button>
                <span className={styles.month} aria-hidden="true">
                  {monthName(index, { month: 'short' })}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className={styles.caption} aria-live="polite">
        {shown < 0 ? (
          <Typewriter
            key={`start-${i18n.language}-${skipped}`}
            instant={skipped}
            as="p"
            className={styles.muted}
            text={t('story.start')}
            start={introTyped}
            onDone={() => setCaptionTyped(-1)}
          />
        ) : (
          <>
            <div className={styles.captionTop}>
              <span className={styles.captionMonth}>
                {monthName(shown, { month: 'long', year: 'numeric' })}
              </span>
              <span
                className={STORY_MONTHS[shown]!.achieved ? styles.chipAchieved : styles.chipMissed}
              >
                {STORY_MONTHS[shown]!.achieved ? t('story.achieved') : t('story.notAchieved')}
              </span>
            </div>
            <Typewriter
              key={`month-${shown}-${i18n.language}-${skipped}`}
              instant={skipped}
              as="p"
              text={t(`story.months.${STORY_MONTHS[shown]!.key}`)}
              onDone={() => setCaptionTyped(shown)}
            />
          </>
        )}
      </div>

      {endingReady && (
        <div className={styles.ending}>
          <h2 className={styles.endingTitle}>{t('story.ending.title')}</h2>
          <Typewriter
            key={`ending-${i18n.language}-${skipped}`}
            instant={skipped}
            as="p"
            text={t('story.ending.body')}
            onDone={() => setEndingTyped(true)}
          />
          {endingTyped && (
            <>
              <p className={styles.cta}>{t('story.cta')}</p>
              {failed && (
                <p role="alert" className={styles.alert}>
                  {t('auth.errors.generic')}
                </p>
              )}
              <button
                type="button"
                className={styles.primary}
                aria-busy={saving || undefined}
                onClick={() => void finish()}
              >
                {t('story.continue')}
              </button>
            </>
          )}
        </div>
      )}

      <p className={styles.fine}>{t('story.disclaimer')}</p>
    </section>
  );
}
