import { z } from 'zod';
import type en from '@/locales/en.json';

// Messages are translation keys. The form translates them, so errors follow the current language.
export type AuthMessage = `auth.errors.${keyof (typeof en)['auth']['errors']}`;
export const MIN_PASSWORD_LENGTH = 8; // also set in Supabase (config.toml and both projects)

const email = z.string().trim().toLowerCase().pipe(z.email('auth.errors.emailInvalid'));

const newPassword = z.string().min(MIN_PASSWORD_LENGTH, 'auth.errors.passwordTooShort');
const terms = z.boolean().refine((accepted) => accepted, 'auth.errors.termsRequired');

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'auth.errors.nameRequired').max(50, 'auth.errors.nameTooLong'),
  email,
  password: newPassword,
  terms,
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'auth.errors.passwordRequired'),
});

export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ password: newPassword });
export const completeAccountSchema = z.object({ terms });

export type SignUpValues = z.input<typeof signUpSchema>;
export type SignInValues = z.input<typeof signInSchema>;
export type ForgotPasswordValues = z.input<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.input<typeof resetPasswordSchema>;
export type CompleteAccountValues = z.input<typeof completeAccountSchema>;
