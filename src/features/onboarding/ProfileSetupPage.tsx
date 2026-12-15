import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import formStyles from '@/features/auth/AuthForm.module.css';
import { useSession } from '@/features/auth/session';
import { addressKey } from '@/features/settings/addressSync';
import { setAddress } from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';
import { TextField } from '@/shared/ui/TextField';
import { onboardingKey, type OnboardingStatus } from './onboarding';
import styles from './ProfileSetupPage.module.css';
import {
  normalizeUsername,
  profileSetupSchema,
  username as usernameRules,
  type ProfileMessage,
  type ProfileSetupValues,
} from './profileSchema';

// How long typing pauses before the availability check runs.
const CHECK_DELAY_MS = 400;

async function isAvailable(candidate: string) {
  const { data, error } = await supabase.rpc('username_available', { candidate });
  if (error) throw error;
  return data;
}

// Waits until the value stops changing for a moment.
function useSettled(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

// Username and privacy, after the tour (decisions in #30 and #36). "Private" is preselected
// (schema decision 12). The database enforces the username rules and uniqueness; the live check
// only helps the user pick a free one.
export function ProfileSetupPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: session } = useSession();
  const [failed, setFailed] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProfileSetupValues>({
    resolver: zodResolver(profileSetupSchema),
    defaultValues: { username: '', privacy: 'private', address: 'neutral' },
  });

  const typed = useWatch({ control, name: 'username' });
  const settled = useSettled(typed);
  const checkable = settled === typed && usernameRules.safeParse(settled).success;
  const availability = useQuery({
    queryKey: ['username', settled, 'available'],
    enabled: checkable,
    staleTime: 30_000,
    retry: false,
    queryFn: () => isAvailable(settled),
  });

  const field = register('username', {
    onChange: (event: { target: HTMLInputElement }) => {
      event.target.value = normalizeUsername(event.target.value);
    },
  });

  const submit = handleSubmit(async ({ username, privacy, address }) => {
    if (!session) return;
    setFailed(false);
    if (availability.data === false && settled === username) {
      setError('username', { message: 'profileSetup.errors.notAvailable' });
      return;
    }
    const { error } = await supabase
      .from('profiles')
      .update({
        username,
        is_private: privacy === 'private',
        addressed_as: address === 'neutral' ? null : address,
      })
      .eq('id', session.user.id);
    // 23505: taken in the meantime. 23514: a reserved name, or rules the site did not catch.
    if (error?.code === '23505' || error?.code === '23514') {
      setError('username', { message: 'profileSetup.errors.notAvailable' });
      return;
    }
    if (error) {
      setFailed(true);
      return;
    }
    // Hebrew follows the choice from the next screen on (#95).
    const addressedAs = address === 'neutral' ? null : address;
    queryClient.setQueryData(addressKey(session.user.id), addressedAs);
    await setAddress(addressedAs);
    queryClient.setQueryData<OnboardingStatus>(
      onboardingKey(session.user.id),
      (status) => status && { ...status, profileDone: true },
    );
    // Straight on to journey setup, which can also be left for later (decision of 10.11).
    void navigate(paths.journeySetup);
  });

  const formError = errors.username?.message as ProfileMessage | undefined;
  // The live check, announced politely: checking, available, taken, or could not check.
  let status: { text: string; tone: 'muted' | 'ok' | 'warn' } | undefined;
  if (!formError && checkable) {
    if (availability.isPending) status = { text: t('profileSetup.checking'), tone: 'muted' };
    else if (availability.isError) status = { text: t('profileSetup.checkFailed'), tone: 'muted' };
    else if (availability.data) status = { text: t('profileSetup.available'), tone: 'ok' };
    else status = { text: t('profileSetup.taken'), tone: 'warn' };
  }

  return (
    <section className={formStyles.card}>
      <h1 className={formStyles.title}>{t('profileSetup.title')}</h1>
      <form
        className={formStyles.form}
        noValidate
        onSubmit={(event) => {
          if (isSubmitting) event.preventDefault();
          else void submit(event);
        }}
      >
        <p className={formStyles.muted}>{t('profileSetup.intro')}</p>
        <TextField
          label={t('profileSetup.username')}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          dir="ltr"
          error={formError && t(formError)}
          hint={t('profileSetup.usernameHint')}
          {...field}
        />
        <p className={status ? styles[status.tone] : styles.muted} role="status">
          {status?.text}
        </p>

        <fieldset className={styles.privacy}>
          <legend className={styles.legend}>{t('profileSetup.address')}</legend>
          {(['female', 'male', 'neutral'] as const).map((option) => (
            <label key={option} className={styles.option}>
              <input type="radio" value={option} {...register('address')} />
              <span>
                <span className={styles.optionTitle}>{t(`profileSetup.addressAs.${option}`)}</span>
                <span className={styles.optionHint}>
                  {t(`profileSetup.addressAs.${option}Example`)}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.privacy}>
          <legend className={styles.legend}>{t('profileSetup.privacy')}</legend>
          {(['private', 'public'] as const).map((option) => (
            <label key={option} className={styles.option}>
              <input type="radio" value={option} {...register('privacy')} />
              <span>
                <span className={styles.optionTitle}>{t(`profileSetup.${option}`)}</span>
                <span className={styles.optionHint}>{t(`profileSetup.${option}Hint`)}</span>
              </span>
            </label>
          ))}
          <p className={styles.note}>{t('profileSetup.privacyNote')}</p>
        </fieldset>

        {failed && (
          <p className={formStyles.alert} role="alert">
            {t('profileSetup.failed')}
          </p>
        )}
        <button type="submit" className={formStyles.primary}>
          {t('profileSetup.submit')}
        </button>
      </form>
    </section>
  );
}
