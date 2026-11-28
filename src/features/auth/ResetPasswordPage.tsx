import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { supabase } from '@/shared/lib/supabase';
import { TextField } from '@/shared/ui/TextField';
import { authErrorKey, type AuthErrorKey } from './authErrors';
import { resetPasswordSchema, type AuthMessage, type ResetPasswordValues } from './authSchemas';
import styles from './AuthForm.module.css';
import { useSession } from './session';

// The link in the reset email signs the user in, so this screen sits outside both guards:
// PublicOnly would send them home before they chose a password.
export function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: session, isPending } = useSession();
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '' },
  });

  const submit = handleSubmit(async ({ password }) => {
    setFormError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setFormError(authErrorKey(error));
    else void navigate(paths.home, { replace: true });
  });

  if (isPending) return null;

  return (
    <section className={styles.card}>
      <h1 className={styles.title}>{t('auth.reset.title')}</h1>
      {session ? (
        <form
          className={styles.form}
          noValidate
          onSubmit={(event) => {
            if (isSubmitting) event.preventDefault();
            else void submit(event);
          }}
        >
          <TextField
            label={t('auth.reset.newPassword')}
            type="password"
            dir="ltr"
            autoComplete="new-password"
            hint={t('auth.fields.passwordHint')}
            error={errors.password?.message && t(errors.password.message as AuthMessage)}
            {...register('password')}
          />
          {formError && (
            <p role="alert" className={styles.alert}>
              {t(formError)}
            </p>
          )}
          <button type="submit" className={styles.primary} aria-busy={isSubmitting || undefined}>
            {isSubmitting ? t('auth.submitting') : t('auth.reset.submit')}
          </button>
        </form>
      ) : (
        <>
          <p>{t('auth.reset.expired')}</p>
          <Link to={paths.forgotPassword} className={styles.link}>
            {t('auth.reset.requestNew')}
          </Link>
        </>
      )}
    </section>
  );
}
