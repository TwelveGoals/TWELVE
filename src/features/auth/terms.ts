import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/shared/lib/supabase';

// The terms are still being written. Bump the version when they are published.
export const TERMS_VERSION = 'draft-2026-10';

// Sign-up has no session until the email is verified, so the accepted version travels in the
// user metadata and is written to terms_acceptances on the first verified sign-in (decision in #13).
// A query rather than an effect: it runs once per user and version, even across re-renders.
export function useRecordTermsAcceptance(session: Session | null | undefined) {
  const metadata = session?.user.user_metadata as Record<string, unknown> | undefined;
  const version = metadata?.terms_version;

  useQuery({
    queryKey: ['terms', session?.user.id, version],
    enabled: Boolean(session?.user.email_confirmed_at) && typeof version === 'string',
    staleTime: Infinity,
    queryFn: async () => {
      const { error } = await supabase
        .from('terms_acceptances')
        .insert({ terms_version: version as string });
      // 23505: already recorded (another tab or device got there first).
      if (error && error.code !== '23505') throw error;
      return true;
    },
  });
}
