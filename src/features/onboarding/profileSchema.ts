import { z } from 'zod';
import type en from '@/locales/en.json';

// Messages are translation keys, translated by the form.
export type ProfileMessage = `profileSetup.errors.${keyof (typeof en)['profileSetup']['errors']}`;

// The same rules as private.is_valid_username() in the database (decision in #30). The reserved
// names live only there: username_available() answers "not available" for them.
export const username = z
  .string()
  .min(1, 'profileSetup.errors.required')
  .min(3, 'profileSetup.errors.tooShort')
  .max(20, 'profileSetup.errors.tooLong')
  .regex(/^[a-z0-9._]*$/, 'profileSetup.errors.characters')
  .regex(/^[a-z0-9](?:.*[a-z0-9])?$/, 'profileSetup.errors.edges')
  .refine((value) => !value.includes('..'), 'profileSetup.errors.dots');

export const profileSetupSchema = z.object({
  username,
  privacy: z.enum(['private', 'public']),
  // How Hebrew addresses the user (#95): neutral until chosen.
  address: z.enum(['female', 'male', 'neutral']),
});

export type ProfileSetupValues = z.input<typeof profileSetupSchema>;

// What is typed becomes lowercase, and spaces go (decision in #30).
export function normalizeUsername(value: string) {
  return value.toLowerCase().replace(/\s+/g, '');
}
