import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/shared/lib/supabase';

// Where a new user stands in the flow after the terms: story, then tour and profile (#36).
// One timestamp per step on the profile (decision in #30).
export type OnboardingStatus = {
  storySeen: boolean;
};

export function onboardingKey(userId: string | undefined) {
  return ['profile', userId, 'onboarding'] as const;
}

export function useOnboarding(session: Session | null | undefined) {
  const userId = session?.user.id;

  return useQuery({
    queryKey: onboardingKey(userId),
    enabled: Boolean(userId && session?.user.email_confirmed_at),
    staleTime: Infinity,
    queryFn: async (): Promise<OnboardingStatus> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('story_seen_at')
        .eq('id', userId!);
      if (error) throw error;
      return { storySeen: Boolean(data[0]?.story_seen_at) };
    },
  });
}

export async function markStorySeen(userId: string, now: Date) {
  const { error } = await supabase
    .from('profiles')
    .update({ story_seen_at: now.toISOString() })
    .eq('id', userId);
  if (error) throw error;
}
