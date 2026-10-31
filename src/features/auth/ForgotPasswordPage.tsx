import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { supabase } from '@/shared/lib/supabase';
import { TextField } from '@/shared/ui/TextField';
import { authErrorKey, resetRedirectUrl, type AuthErrorKey } from './authErrors';
import { forgotPasswordSchema, type AuthMessage, type ForgotPasswordValues } from './authSchemas';
import styles from './AuthForm.module.css';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const submit = handleSubmit(async ({ email }) => {
    setFormError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: resetRedirectUrl(),
    });
    // The same message whether or not the address has an account, so addresses cannot be probed.
    if (error) setFormError(authErrorKey(error));
    else setSentTo(email);
  });

  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{t('auth.forgot.title')}</h1>
      {sentTo ? (
        <p role="status" className={styles.success}>
          <Trans
            i18nKey="auth.forgot.sent"
            values={{ email: sentTo }}
            components={{ email: <bdi className={styles.email} /> }}
          />
        </p>
      ) : (
        <form
          className={styles.form}
          noValidate
          onSubmit={(event) => {
            if (isSubmitting) event.preventDefault();
            else void submit(event);
          }}
        >
          <p className={styles.muted}>{t('auth.forgot.intro')}</p>
          <TextField
            label={t('auth.fields.email')}
            type="email"
            dir="ltr"
            placeholder="name@example.com"
            autoComplete="email"
            error={errors.email?.message && t(errors.email.message as AuthMessage)}
            {...register('email')}
          />
          {formError && (
            <p role="alert" className={styles.alert}>
              {t(formError)}
            </p>
          )}
          <button type="submit" className={styles.primary} aria-busy={isSubmitting || undefined}>
            {isSubmitting ? t('auth.submitting') : t('auth.forgot.submit')}
          </button>
        </form>
      )}
      <Link to={paths.signIn} className={styles.link}>
        {t('auth.verify.backToSignIn')}
      </Link>
    </section>
  );
}
