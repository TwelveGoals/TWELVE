import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/shared/lib/supabase';

// Where a new user stands in the flow after the terms: story, tour, profile, then home.
// One timestamp per step on the profile; the profile step is done once a username is set
// (decision in #30).
export type OnboardingStatus = {
  storySeen: boolean;
  tourDone: boolean;
  profileDone: boolean;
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
        .select('story_seen_at, tour_done_at, username')
        .eq('id', userId!);
      if (error) throw error;
      return {
        storySeen: Boolean(data[0]?.story_seen_at),
        tourDone: Boolean(data[0]?.tour_done_at),
        profileDone: Boolean(data[0]?.username),
      };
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

export async function markTourDone(userId: string, now: Date) {
  const { error } = await supabase
    .from('profiles')
    .update({ tour_done_at: now.toISOString() })
    .eq('id', userId);
  if (error) throw error;
}
