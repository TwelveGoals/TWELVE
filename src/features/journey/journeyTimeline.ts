import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { practiceRoot } from '@/features/practice/practice';
import { supabase } from '@/shared/lib/supabase';
import type { ConditionCode, GoalFields, MetricType } from './journeySetup';

// The journey page (#72): the 12 months with their goals, and the sessions of the month opened.

export type TimelineStation = {
  id: string;
  monthIndex: number;
  startsOn: string;
  skillId: string | null;
  challenge: string | null;
  confirmedAt: string | null;
  result: 'reached' | 'not_reached' | null;
} & GoalFields;

// Under the practice key, so a new session refreshes the page too.
export function useJourneyTimeline(session: Session | null | undefined) {
  const userId = session?.user.id;
  return useQuery({
    queryKey: [...practiceRoot, 'timeline', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<TimelineStation[] | null> => {
      const { data, error } = await supabase
        .from('journeys')
        .select(
          'id, starts_on, stations(id, month_index, starts_on, skill_id, challenge, confirmed_at, result, metric_type, target, unit_id, conditions, audience_size, sessions_per_week, minutes_per_session)',
        )
        .order('starts_on', { ascending: false })
        .limit(1);
      if (error) throw error;
      const journey = data[0];
      if (!journey) return null;
      return journey.stations
        .map((row) => ({
          id: row.id,
          monthIndex: row.month_index,
          startsOn: row.starts_on,
          skillId: row.skill_id,
          challenge: row.challenge,
          confirmedAt: row.confirmed_at,
          result: row.result as TimelineStation['result'],
          metricType: row.metric_type as MetricType | null,
          target: row.target,
          unitId: row.unit_id,
          conditions: (row.conditions ?? []) as ConditionCode[],
          audienceSize: row.audience_size,
          sessionsPerWeek: row.sessions_per_week,
          minutesPerSession: row.minutes_per_session,
        }))
        .sort((a, b) => a.monthIndex - b.monthIndex);
    },
  });
}

export type DayLog = {
  id: string;
  practicedOn: string;
  minutes: number;
  value: number | null;
  done: boolean;
  conditionsMet: ConditionCode[];
  // Private: only the user sees it (#67).
  note: string | null;
};

// The sessions of one month, oldest first, for the calendar and the day's log.
export function useMonthLogs(stationId: string | undefined) {
  return useQuery({
    queryKey: [...practiceRoot, 'month-logs', stationId],
    enabled: Boolean(stationId),
    queryFn: async (): Promise<DayLog[]> => {
      const { data, error } = await supabase
        .from('practice_logs')
        .select('id, practiced_on, minutes, value, done, conditions_met, note, created_at')
        .eq('station_id', stationId!)
        .order('practiced_on')
        .order('created_at');
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        practicedOn: row.practiced_on,
        minutes: row.minutes,
        value: row.value,
        done: row.done,
        conditionsMet: row.conditions_met as ConditionCode[],
        note: row.note,
      }));
    },
  });
}
