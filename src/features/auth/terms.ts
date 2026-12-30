import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/shared/lib/supabase';

// The version every user accepts. A new version asks everyone to accept again on their next
// sign-in (the complete-account screen). Beta terms published on 3.12 (#100); a lawyer reviews
// them before launch, and that review brings a new version. Updated on 17.12 without a new version
// (#122): deleting the account moved into settings, a change in the user's favor. Launch version
// on 30.12: the beta section became "First version", so everyone accepts again. The lawyer's
// review moved to after launch.
export const TERMS_VERSION = 'launch-2026-12';
export const TERMS_PUBLISHED_ON = '2026-12-31';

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
