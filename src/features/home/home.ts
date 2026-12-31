import { useQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { challengeIn } from '@/features/journey/goalText';
import type { Library } from '@/features/journey/journeySetup';
import { practiceRoot } from '@/features/practice/practice';
import { supabase } from '@/shared/lib/supabase';

// Data for home (#70) beyond the practice status: the pace of the month and the week's check-in.

export type Tone = 'gentle' | 'balanced' | 'firm';

export type Pace = { planned: number; done: number; gap: number; tone: Tone | null };

// Gap and tone (rule 6), computed by the database on the product clock (#68). Under the practice
// key, so a new log refreshes it. Null for a month without a pace (empty, or not started).
export function usePace(stationId: string | undefined) {
  return useQuery({
    queryKey: [...practiceRoot, 'pace', stationId],
    enabled: Boolean(stationId),
    queryFn: async (): Promise<Pace | null> => {
      const { data, error } = await supabase.rpc('station_pace', { station_id: stationId! });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : undefined;
      return row ? { ...row, tone: (row.tone as Tone | null) ?? null } : null;
    },
  });
}

export const checkinRoot = ['checkins'] as const;

// Whether the check-in of the week starting on weekStartsOn was already sent.
export function useCheckinDone(userId: string | undefined, weekStartsOn: string | null) {
  return useQuery({
    queryKey: [...checkinRoot, userId, weekStartsOn],
    enabled: Boolean(userId && weekStartsOn),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('weekly_checkins')
        .select('id')
        .eq('week_starts_on', weekStartsOn!)
        .limit(1);
      if (error) throw error;
      return (data ?? []).length > 0;
    },
  });
}

// The category's colors for the month view, set on home's layout.
export function categoryColors(library: Library, skillId: string | null) {
  const skill = library.skills.find((s) => s.id === skillId);
  const code = library.categories.find((c) => c.id === skill?.category_id)?.code ?? 'habits';
  return {
    '--cat': `var(--cat-${code})`,
    '--cat-grad': `var(--grad-cat-${code})`,
  } as CSSProperties;
}

// Formats a date of the form YYYY-MM-DD, read as a calendar day (no time zone shift).
export function formatDay(day: string, language: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

// The challenge in words: the user's own wording, or the skill's description.
export function challengeOf(
  station: { challenge: string | null; skillId: string | null },
  library: Library,
  language: string,
) {
  const skill = library.skills.find((s) => s.id === station.skillId);
  return challengeIn(station.challenge, skill, language).title;
}
