import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

export function readSupabaseEnv(env: Partial<ImportMetaEnv>) {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  const missing = [!url && 'VITE_SUPABASE_URL', !key && 'VITE_SUPABASE_PUBLISHABLE_KEY'].filter(
    Boolean,
  );

  if (!url || !key) {
    throw new Error(
      `Missing ${missing.join(' and ')}. Copy .env.example to .env.local and fill in the values ` +
        'from Supabase (twelve-staging > Project Settings > API Keys).',
    );
  }
  if (/^sb_secret_/.test(key)) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key.');
  }
  return { url, key };
}

const { url, key } = readSupabaseEnv(import.meta.env);

// The one Supabase client for the whole app. Access rules are enforced by RLS in the database.
export const supabase = createClient<Database>(url, key);
