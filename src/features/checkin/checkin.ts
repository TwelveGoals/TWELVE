import { useQuery } from '@tanstack/react-query';
import { checkinRoot } from '@/features/home/home';
import { supabase } from '@/shared/lib/supabase';

// The weekly check-in (#71). The database checks the week (Sunday, open Thursday to Saturday night, #86) and
// fills in the user and the journey (#67).

export const FEELINGS = ['hard', 'challenging', 'okay', 'good', 'great'] as const;
export type Feeling = (typeof FEELINGS)[number];

// What helped and what got in the way are stored as one text each (up to 300 characters): the
// chosen shortcuts and the user's own words, in her language, joined with " · ".
export const NOTE_SEPARATOR = ' · ';
export const NOTE_MAX = 300;
export const OWN_MAX = 60;

export function joinNotes(notes: string[]) {
  const text = notes.join(NOTE_SEPARATOR);
  return text ? text.slice(0, NOTE_MAX) : null;
}

export type SavedCheckin = {
  id: string;
  feeling: number;
  helped: string | null;
  hindered: string | null;
};

// The week's check-in if it was already sent: it can still change until Saturday night (Miri, 19.11).
export function useWeekCheckin(userId: string | undefined, weekStartsOn: string | null) {
  return useQuery({
    queryKey: [...checkinRoot, userId, weekStartsOn, 'row'],
    enabled: Boolean(userId && weekStartsOn),
    queryFn: async (): Promise<SavedCheckin | null> => {
      const { data, error } = await supabase
        .from('weekly_checkins')
        .select('id, feeling, helped, hindered')
        .eq('week_starts_on', weekStartsOn!)
        .limit(1);
      if (error) throw error;
      return (data?.[0] as SavedCheckin | undefined) ?? null;
    },
  });
}

export function splitNotes(text: string | null) {
  return text ? text.split(NOTE_SEPARATOR).filter(Boolean) : [];
}

export async function updateCheckin(
  id: string,
  input: { feeling: number; helped: string | null; hindered: string | null },
) {
  const { error } = await supabase.from('weekly_checkins').update(input).eq('id', id);
  if (error) throw error;
}

export async function saveCheckin(input: {
  weekStartsOn: string;
  feeling: number;
  helped: string | null;
  hindered: string | null;
}) {
  // user_id and journey_id are set by the database; the generated type cannot know a trigger does.
  const { error } = await supabase.from('weekly_checkins').insert({
    week_starts_on: input.weekStartsOn,
    feeling: input.feeling,
    helped: input.helped,
    hindered: input.hindered,
  } as never);
  if (error) throw error;
}
