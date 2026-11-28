import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/shared/lib/supabase';

// The terms are still being written. Bump the version when they are published.
export const TERMS_VERSION = 'draft-2026-10';

export type TermsStatus = {
  accepted: boolean;
  // No version accepted before: a new account, whose profile still needs the browser's details.
  firstAcceptance: boolean;
};

export function termsStatusKey(userId: string | undefined) {
  return ['terms', userId, TERMS_VERSION] as const;
}

export async function recordTermsAcceptance() {
  const { error } = await supabase
    .from('terms_acceptances')
    .insert({ terms_version: TERMS_VERSION });
  // 23505: already recorded (another tab or device got there first).
  if (error && error.code !== '23505') throw error;
}

// Whether the signed-in user accepted the current terms (decision in #17).
// Email sign-up ticks the box before the account exists, so that version travels in the user
// metadata and is recorded here on the first verified sign-in (decision in #13). Everyone else
// (Google, or a new terms version) accepts on the complete-account screen.
export function useTermsStatus(session: Session | null | undefined) {
  const userId = session?.user.id;
  const metadata = session?.user.user_metadata as Record<string, unknown> | undefined;
  const signUpVersion = metadata?.terms_version;

  return useQuery({
    queryKey: termsStatusKey(userId),
    enabled: Boolean(userId && session?.user.email_confirmed_at),
    staleTime: Infinity,
    queryFn: async (): Promise<TermsStatus> => {
      const { data, error } = await supabase
        .from('terms_acceptances')
        .select('terms_version')
        .eq('user_id', userId!);
      if (error) throw error;

      if (data.some((row) => row.terms_version === TERMS_VERSION)) {
        return { accepted: true, firstAcceptance: false };
      }
      if (signUpVersion === TERMS_VERSION) {
        await recordTermsAcceptance();
        return { accepted: true, firstAcceptance: false };
      }
      return { accepted: false, firstAcceptance: data.length === 0 };
    },
  });
}
