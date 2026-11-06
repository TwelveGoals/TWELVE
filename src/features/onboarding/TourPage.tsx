import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from '@/features/auth/session';
import { useAppNow } from '@/shared/lib/clock';
import { Icon, type IconName } from '@/shared/ui/Icon';
import formStyles from '@/features/auth/AuthForm.module.css';
import { markTourDone, onboardingKey, useOnboarding, type OnboardingStatus } from './onboarding';
import styles from './TourPage.module.css';

// The five tour steps (decision in #36): the mockup's four, plus how the result is decided.
const STEPS = [
  { key: 'journey', icon: 'calendar' },
  { key: 'lock', icon: 'lock' },
  { key: 'log', icon: 'check' },
  { key: 'result', icon: 'trophy' },
  { key: 'follow', icon: 'users' },
] as const satisfies readonly { key: string; icon: IconName }[];

// The mandatory tour after the story. No skip: "continue" is on the last step only.
// Going through it again later saves nothing.
export function TourPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { data: onboarding } = useOnboarding(session);
  const navigate = useNavigate();
  const appNow = useAppNow();
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const step = STEPS[index] ?? STEPS[0];
  const last = index === STEPS.length - 1;
  const progress = { step: index + 1, total: STEPS.length };

  // Each step is a new screen for screen readers too: focus moves to its title.
  const go = (next: number) => {
    setIndex(next);
    requestAnimationFrame(() => titleRef.current?.focus());
  };

  const finish = async () => {
    if (!session || saving) return;
    // Home, where the guards send the user on to the profile step if it is still open.
    if (onboarding?.tourDone) {
      void navigate(paths.home);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await markTourDone(session.user.id, appNow());
      queryClient.setQueryData<OnboardingStatus>(
        onboardingKey(session.user.id),
        (status) => status && { ...status, tourDone: true },
      );
      void navigate(paths.home);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <section className={`${formStyles.card} ${styles.tour}`}>
      <p className={styles.progress} aria-label={t('tour.progressLabel', progress)}>
        <bdi className={styles.number}>{t('tour.progress', progress)}</bdi>
      </p>
      <div className={styles.illustration}>
        <Icon name={step.icon} className={styles.icon} />
      </div>
      <h1 ref={titleRef} tabIndex={-1} className={`${formStyles.title} ${styles.title}`}>
        {t(`tour.steps.${step.key}.title`)}
      </h1>
      <p className={styles.text}>{t(`tour.steps.${step.key}.text`)}</p>
      {step.key === 'journey' && (
        <Link to={paths.story} className={styles.storyLink}>
          {t('tour.watchStory')}
        </Link>
      )}
      <ol className={styles.dots} aria-hidden="true">
        {STEPS.map((item, i) => (
          <li key={item.key} className={i === index ? styles.dotOn : styles.dot} />
        ))}
      </ol>
      {failed && (
        <p className={formStyles.alert} role="alert">
          {t('tour.failed')}
        </p>
      )}
      <div className={styles.actions}>
        {index > 0 && (
          <button type="button" className={formStyles.secondary} onClick={() => go(index - 1)}>
            {t('tour.back')}
          </button>
        )}
        <button
          type="button"
          className={formStyles.primary}
          onClick={() => (last ? void finish() : go(index + 1))}
        >
          {last ? t('tour.continue') : t('tour.next')}
        </button>
      </div>
    </section>
  );
}
