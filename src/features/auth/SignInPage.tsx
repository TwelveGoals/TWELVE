import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { supabase } from '@/shared/lib/supabase';
import { TextField } from '@/shared/ui/TextField';
import { AuthHero } from './AuthHero';
import { authErrorKey, type AuthErrorKey } from './authErrors';
import { signInSchema, type AuthMessage, type SignInValues } from './authSchemas';
import styles from './AuthForm.module.css';
import { GoogleButton } from './GoogleButton';

export function SignInPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error?.code === 'email_not_confirmed') {
      void navigate(paths.verifyEmail, { state: { email } });
      return;
    }
    // On success the session listener updates the cache and PublicOnly sends the user home.
    if (error) setFormError(authErrorKey(error));
  });

  return (
    <>
      <AuthHero title={t('auth.signIn')} />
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
          autoComplete="current-password"
          error={errors.password?.message && t(errors.password.message as AuthMessage)}
          {...register('password')}
        />
        <Link to={paths.forgotPassword} className={styles.link}>
          {t('auth.forgotPassword')}
        </Link>
        {formError && (
          <p role="alert" className={styles.alert}>
            {t(formError)}
          </p>
        )}
        <button type="submit" className={styles.primary} aria-busy={isSubmitting || undefined}>
          {isSubmitting ? t('auth.submitting') : t('auth.signIn')}
        </button>
      </form>
    </>
  );
}
