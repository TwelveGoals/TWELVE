import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { supabase } from '@/shared/lib/supabase';
import { TextField } from '@/shared/ui/TextField';
import { AuthHero } from './AuthHero';
import { authErrorKey, browserTimeZone, emailRedirectUrl, type AuthErrorKey } from './authErrors';
import { signUpSchema, type AuthMessage, type SignUpValues } from './authSchemas';
import styles from './AuthForm.module.css';
import { GoogleButton } from './GoogleButton';
import { TERMS_VERSION } from './terms';

export function SignUpPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: '', email: '', password: '', terms: false },
  });

  const submit = handleSubmit(async ({ name, email, password }) => {
    setFormError(null);
    // The profile trigger reads full_name, language and time_zone (migration 20261026160000).
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: emailRedirectUrl(),
        data: {
          full_name: name,
          language: i18n.language,
          time_zone: browserTimeZone(),
          terms_version: TERMS_VERSION,
        },
      },
    });
    if (error) {
      setFormError(authErrorKey(error));
      return;
    }
    // Same screen whether or not the email was already registered, so addresses cannot be probed.
    void navigate(paths.verifyEmail, { state: { email } });
  });

  return (
    <>
      <AuthHero title={t('auth.signUp')} />
      <GoogleButton />
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          if (isSubmitting) event.preventDefault();
          else void submit(event);
        }}
      >
        <TextField
          label={t('auth.fields.name')}
          placeholder={t('auth.fields.namePlaceholder')}
          autoComplete="name"
          error={errors.name?.message && t(errors.name.message as AuthMessage)}
          {...register('name')}
        />
        <TextField
          label={t('auth.fields.email')}
          type="email"
          dir="ltr"
          placeholder="name@example.com"
          autoComplete="email"
          error={errors.email?.message && t(errors.email.message as AuthMessage)}
          {...register('email')}
        />
        <TextField
          label={t('auth.fields.password')}
          type="password"
          dir="ltr"
          autoComplete="new-password"
          hint={t('auth.fields.passwordHint')}
          error={errors.password?.message && t(errors.password.message as AuthMessage)}
          {...register('password')}
        />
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
        {formError && (
          <p role="alert" className={styles.alert}>
            {t(formError)}
          </p>
        )}
        <button type="submit" className={styles.primary} aria-busy={isSubmitting || undefined}>
          {isSubmitting ? t('auth.submitting') : t('auth.createAccount')}
        </button>
      </form>
    </>
  );
}
