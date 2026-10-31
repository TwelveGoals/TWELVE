import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { supabase } from '@/shared/lib/supabase';
import { browserTimeZone } from './authErrors';
import { completeAccountSchema, type AuthMessage, type CompleteAccountValues } from './authSchemas';
import styles from './AuthForm.module.css';
import { useSession } from './session';
import { recordTermsAcceptance, termsStatusKey, useTermsStatus, type TermsStatus } from './terms';

// After the first Google sign-in, or when the terms change (decisions in #17).
// RequireTermsPending only shows it to a verified user who has not accepted the current terms.
export function CompleteAccountPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { data: status } = useTermsStatus(session);
  const [failed, setFailed] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CompleteAccountValues>({
    resolver: zodResolver(completeAccountSchema),
    defaultValues: { terms: false },
  });

  const submit = handleSubmit(async () => {
    if (!session) return;
    setFailed(false);
    try {
      await recordTermsAcceptance();
      // A new account takes the language and time zone of this browser, as email sign-up does.
      // An existing account keeps its own: a time zone change only applies next month (rule 8).
      if (status?.firstAcceptance) {
        const { error } = await supabase
          .from('profiles')
          .update({ language: i18n.language, time_zone: browserTimeZone() })
          .eq('id', session.user.id);
        if (error) throw error;
      }
      // The guard sees the change and sends the user home.
      queryClient.setQueryData<TermsStatus>(termsStatusKey(session.user.id), {
        accepted: true,
        firstAcceptance: false,
      });
    } catch {
      setFailed(true);
    }
  });

  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{t('auth.complete.title')}</h1>
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          if (isSubmitting) event.preventDefault();
          else void submit(event);
        }}
      >
        <p className={styles.muted}>{t('auth.complete.intro')}</p>
        <div className={styles.checkField}>
          <label className={styles.check}>
            <input
              type="checkbox"
              aria-invalid={errors.terms ? true : undefined}
              aria-describedby={errors.terms ? 'terms-error' : undefined}
              {...register('terms')}
            />
            <span>
              <Trans
                i18nKey="auth.termsConsent"
                components={{
                  terms: (
                    <Link to={paths.terms} target="_blank" rel="noopener" className={styles.link} />
                  ),
                }}
              />
            </span>
          </label>
          {errors.terms?.message && (
            <p id="terms-error" className={styles.checkError}>
              {t(errors.terms.message as AuthMessage)}
            </p>
          )}
        </div>
        {failed && (
          <p role="alert" className={styles.alert}>
            {t('auth.errors.generic')}
          </p>
        )}
        <button type="submit" className={styles.primary} aria-busy={isSubmitting || undefined}>
          {isSubmitting ? t('auth.submitting') : t('auth.complete.submit')}
        </button>
      </form>
    </section>
  );
}
