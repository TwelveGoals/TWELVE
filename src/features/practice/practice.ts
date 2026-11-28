import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import type { ConditionCode, GoalFields, MetricType } from '@/features/journey/journeySetup';
import type { Database } from '@/shared/lib/database.types';
import { supabase } from '@/shared/lib/supabase';

// Practice logging (#69). Sessions are logged on the station of the current month in the user's
// time zone, and on the 1st also on the month before, whose window is still open (rule 4). The
// database checks everything again (a confirmed goal, a day of the month, the window, #67).

export type PracticeLog = {
  id: string;
  practicedOn: string;
  minutes: number;
  value: number | null;
  done: boolean;
  conditionsMet: string[];
};

export type PracticeStation = {
  id: string;
  monthIndex: number;
  startsOn: string;
  skillId: string | null;
  challenge: string | null;
  confirmedAt: string | null;
  result: 'reached' | 'not_reached' | null;
  logs: PracticeLog[];
} & GoalFields;

// One of the journey's 12 months, for the stations strip on home (#70).
export type JourneyMonth = {
  monthIndex: number;
  startsOn: string;
  skillId: string | null;
  confirmedAt: string | null;
  result: 'reached' | 'not_reached' | null;
};

export type PracticeStatus = {
  // The journey's first month, to tell "not started yet" from "an empty month".
  journeyStartsOn: string | null;
  current: PracticeStation | null;
  previous: PracticeStation | null;
  months: JourneyMonth[];
};

export const practiceRoot = ['practice'] as const;

export function practiceKey(userId: string | undefined, monthStart: string) {
  return [...practiceRoot, userId, monthStart] as const;
}

// The 1st of the month before, as YYYY-MM-DD.
function monthBefore(monthStart: string) {
  const start = new Date(`${monthStart}T00:00:00Z`);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1))
    .toISOString()
    .slice(0, 10);
}

// The stations of this month and the month before, with their sessions. monthStart is the 1st of
// the current month in the user's time zone; empty until the time zone is known.
export function usePracticeStatus(session: Session | null | undefined, monthStart: string) {
  const userId = session?.user.id;

  return useQuery({
    queryKey: practiceKey(userId, monthStart),
    enabled: Boolean(userId && monthStart),
    queryFn: async (): Promise<PracticeStatus> => {
      const { data, error } = await supabase
        .from('journeys')
        .select(
          'id, starts_on, stations(id, month_index, starts_on, skill_id, challenge, confirmed_at, result, metric_type, target, unit_id, conditions, audience_size, sessions_per_week, minutes_per_session)',
        )
        .order('starts_on', { ascending: false })
        .limit(1);
      if (error) throw error;
      const journey = data[0];
      const pick = (startsOn: string): PracticeStation | null => {
        const row = journey?.stations.find((s) => s.starts_on === startsOn);
        return row
          ? {
              id: row.id,
              monthIndex: row.month_index,
              startsOn: row.starts_on,
              skillId: row.skill_id,
              challenge: row.challenge,
              confirmedAt: row.confirmed_at,
              result: row.result as PracticeStation['result'],
              metricType: row.metric_type as MetricType | null,
              target: row.target,
              unitId: row.unit_id,
              conditions: (row.conditions ?? []) as ConditionCode[],
              audienceSize: row.audience_size,
              sessionsPerWeek: row.sessions_per_week,
              minutesPerSession: row.minutes_per_session,
              logs: [],
            }
          : null;
      };
      const current = pick(monthStart);
      const previous = pick(monthBefore(monthStart));

      const confirmed = [current, previous].filter((s): s is PracticeStation =>
        Boolean(s?.confirmedAt),
      );
      if (confirmed.length > 0) {
        const logs = await supabase
          .from('practice_logs')
          .select('id, station_id, practiced_on, minutes, value, done, conditions_met')
          .in(
            'station_id',
            confirmed.map((s) => s.id),
          )
          .order('practiced_on');
        if (logs.error) throw logs.error;
        for (const log of logs.data) {
          confirmed
            .find((s) => s.id === log.station_id)
            ?.logs.push({
              id: log.id,
              practicedOn: log.practiced_on,
              minutes: log.minutes,
              value: log.value,
              done: log.done,
              conditionsMet: log.conditions_met,
            });
        }
      }

      const months = (journey?.stations ?? [])
        .map((row) => ({
          monthIndex: row.month_index,
          startsOn: row.starts_on,
          skillId: row.skill_id,
          confirmedAt: row.confirmed_at,
          result: row.result as JourneyMonth['result'],
        }))
        .sort((a, b) => a.monthIndex - b.monthIndex);

      return { journeyStartsOn: journey?.starts_on ?? null, current, previous, months };
    },
  });
}

export type NewLog = {
  stationId: string;
  practicedOn: string;
  minutes: number;
  value: number | null;
  done: boolean;
  conditionsMet: string[];
  note: string | null;
};

// Saves one session. The database fills in the user, recalculates the month's result, and refuses
// a closed month (P0001) or a day outside it (23514).
export async function saveLog(log: NewLog) {
  // user_id is set by the database from the station; the generated type cannot know a trigger fills it.
  const { error } = await supabase.from('practice_logs').insert({
    station_id: log.stationId,
    practiced_on: log.practicedOn,
    minutes: log.minutes,
    value: log.value,
    done: log.done,
    conditions_met: log.conditionsMet,
    note: log.note,
  } as Database['public']['Tables']['practice_logs']['Insert']);
  if (error) throw error;
}
