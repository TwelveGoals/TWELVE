import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { localDate, nextJourneyStart } from '@/domain/journeyStart';
import type { Database } from '@/shared/lib/database.types';
import { supabase } from '@/shared/lib/supabase';

// Journey setup (#51 to #53). The journey is created when step 1 continues, and each step saves
// into the first station, so nothing is lost on a refresh (decisions of 10.11).

export type Category = { id: string; code: string; name_he: string; name_en: string };

export type Skill = {
  id: string;
  category_id: string;
  name_he: string | null;
  name_en: string | null;
  description_he: string | null;
  description_en: string | null;
  default_metric_type: string | null;
  default_target: number | null;
  default_unit_id: string | null;
  status: string;
  suggested_by: string | null;
};

export type Unit = {
  id: string;
  // seconds, minutes, hours, reps... Practice logging picks its wheels by it (#69).
  code: string;
  metric_type: string;
  name_he: string;
  name_en: string;
  lower_is_harder: boolean;
};

export type Library = { categories: Category[]; skills: Skill[]; units: Unit[] };

export type MetricType =
  'time' | 'count' | 'duration' | 'distance' | 'score' | 'weight' | 'pace' | 'streak' | 'done';

export type ConditionCode = 'one_go' | 'no_mistakes' | 'no_help' | 'witness' | 'audience';

// The measurable part of the goal and the practice plan (step 2).
export type GoalFields = {
  metricType: MetricType | null;
  target: number | null;
  unitId: string | null;
  conditions: ConditionCode[];
  audienceSize: number | null;
  sessionsPerWeek: number | null;
  minutesPerSession: number | null;
};

export type SetupJourney = {
  id: string;
  // The first day of the month being set up (#94): the journey's first month before it starts,
  // then the next month.
  startsOn: string;
  // 1 to 12. The first month's screens say so; later ones name the month.
  monthIndex: number;
  // This month's goal is already reached: step 2 suggests raising the bar (rule 5).
  raiseBar: boolean;
  station: {
    id: string;
    skillId: string | null;
    // The user's own wording of the goal, when she changed the suggested one.
    challenge: string | null;
    confirmedAt: string | null;
  } & GoalFields;
};

export type JourneyStatus = { timeZone: string; journey: SetupJourney | null };
// The month the setup screens work on (#94). ended: the journey has started and has no next month.
export type SetupStatus = JourneyStatus & { ended: boolean };

export const libraryKey = ['library'] as const;

export function journeyKey(userId: string | undefined) {
  return ['journey', userId, 'current'] as const;
}

// Categories, units, and the user's skills: published ones, her own suggestions, and any skill her
// journey uses, even one an admin hid, rejected or merged since (#123), so its name still shows.
// (RLS also shows admins everyone's suggestions, which nobody else may pick.)
// Only some of them are offered for picking: see isPickable.
export function useSkillLibrary(userId: string | undefined) {
  return useQuery({
    queryKey: [...libraryKey, userId],
    enabled: Boolean(userId),
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<Library> => {
      const [categories, skills, units, stations] = await Promise.all([
        supabase.from('skill_categories').select('id, code, name_he, name_en').order('sort_order'),
        supabase
          .from('skills')
          .select(
            'id, category_id, name_he, name_en, description_he, description_en, default_metric_type, default_target, default_unit_id, status, suggested_by',
          ),
        supabase.from('units').select('id, code, metric_type, name_he, name_en, lower_is_harder'),
        supabase.from('stations').select('skill_id').eq('user_id', userId!),
      ]);
      if (categories.error) throw categories.error;
      if (skills.error) throw skills.error;
      if (units.error) throw units.error;
      if (stations.error) throw stations.error;
      const chosen = new Set(stations.data.map((s) => s.skill_id));
      return {
        categories: categories.data,
        skills: skills.data.filter(
          (skill) =>
            skill.status === 'published' || skill.suggested_by === userId || chosen.has(skill.id),
        ),
        units: units.data,
      };
    },
  });
}

// Offered when choosing a skill: the library, and the user's own suggestions still waiting.
export function isPickable(skill: Skill, userId: string | undefined) {
  return (
    skill.status === 'published' || (skill.status === 'pending' && skill.suggested_by === userId)
  );
}

// The user's latest journey with its first station, and her time zone for dates before it exists.
export function useJourneyStatus(session: Session | null | undefined) {
  const userId = session?.user.id;

  return useQuery({
    queryKey: journeyKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<JourneyStatus> => {
      const [profile, journeys] = await Promise.all([
        supabase.from('profiles').select('time_zone').eq('id', userId!),
        supabase
          .from('journeys')
          .select(
            'id, starts_on, stations(id, month_index, skill_id, challenge, confirmed_at, metric_type, target, unit_id, conditions, audience_size, sessions_per_week, minutes_per_session)',
          )
          .eq('stations.month_index', 1)
          .order('starts_on', { ascending: false })
          .limit(1),
      ]);
      if (profile.error) throw profile.error;
      if (journeys.error) throw journeys.error;
      const row = journeys.data[0];
      const station = row?.stations[0];
      return {
        timeZone: profile.data[0]?.time_zone ?? 'UTC',
        journey:
          row && station
            ? {
                id: row.id,
                startsOn: row.starts_on,
                monthIndex: 1,
                raiseBar: false,
                station: stationFields(station),
              }
            : null,
      };
    },
  });
}

type StationRow = {
  id: string;
  skill_id: string | null;
  challenge: string | null;
  confirmed_at: string | null;
  metric_type: string | null;
  target: number | null;
  unit_id: string | null;
  conditions: string[] | null;
  audience_size: number | null;
  sessions_per_week: number | null;
  minutes_per_session: number | null;
};

function stationFields(station: StationRow): SetupJourney['station'] {
  return {
    id: station.id,
    skillId: station.skill_id,
    challenge: station.challenge,
    confirmedAt: station.confirmed_at,
    metricType: station.metric_type as MetricType | null,
    target: station.target,
    unitId: station.unit_id,
    conditions: (station.conditions ?? []) as ConditionCode[],
    audienceSize: station.audience_size,
    sessionsPerWeek: station.sessions_per_week,
    minutesPerSession: station.minutes_per_session,
  };
}

// The month the setup screens work on (#94, decisions of 6.12): before the journey starts, its
// first month; once it has started, only the next month. `now` is the app's clock.
export function useSetupJourney(session: Session | null | undefined, now: () => Date) {
  const userId = session?.user.id;

  return useQuery({
    queryKey: [...journeyKey(userId), 'setup'] as const,
    enabled: Boolean(userId),
    queryFn: async (): Promise<SetupStatus> => {
      const [profile, journeys] = await Promise.all([
        supabase.from('profiles').select('time_zone').eq('id', userId!),
        supabase
          .from('journeys')
          .select(
            'id, starts_on, stations(id, month_index, starts_on, result, skill_id, challenge, confirmed_at, metric_type, target, unit_id, conditions, audience_size, sessions_per_week, minutes_per_session)',
          )
          .order('starts_on', { ascending: false })
          .limit(1),
      ]);
      if (profile.error) throw profile.error;
      if (journeys.error) throw journeys.error;
      const timeZone = profile.data[0]?.time_zone ?? 'UTC';
      const row = journeys.data[0];
      if (!row) return { timeZone, journey: null, ended: false };

      const today = localDate(now(), timeZone);
      const started = today >= row.starts_on;
      const thisMonth = `${today.slice(0, 8)}01`;
      const targetStart = started ? nextJourneyStart(now(), timeZone) : row.starts_on;
      const target = row.stations.find((s) => s.starts_on === targetStart);
      if (!target) return { timeZone, journey: null, ended: started };
      const current = row.stations.find((s) => s.starts_on === thisMonth);
      return {
        timeZone,
        ended: false,
        journey: {
          id: row.id,
          startsOn: target.starts_on,
          monthIndex: target.month_index,
          raiseBar: started && current?.result === 'reached',
          station: stationFields(target),
        },
      };
    },
  });
}

// "Your own challenge": a pending skill in the user's name and language (rule 9).
export async function suggestSkill(
  userId: string,
  categoryId: string,
  name: string,
  language: 'he' | 'en',
) {
  const { data, error } = await supabase
    .from('skills')
    .insert({
      category_id: categoryId,
      ...(language === 'he' ? { name_he: name } : { name_en: name }),
      status: 'pending',
      suggested_by: userId,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

// Step 1: start the journey if there is none yet, and set the first month's skill and, when the
// user rewrote it, her wording of the goal. A different skill clears the rest of the goal, which
// belonged to the previous one.
export async function chooseSkill(
  userId: string,
  journey: SetupJourney | null,
  skillId: string,
  challenge: string | null,
) {
  let stationId = journey?.station.id;
  if (!journey) {
    // starts_on is set by the database (rule 1); the generated type cannot know a trigger fills it.
    const created = await supabase
      .from('journeys')
      .insert({ user_id: userId } as Database['public']['Tables']['journeys']['Insert'])
      .select('id')
      .single();
    if (created.error) throw created.error;
    const first = await supabase
      .from('stations')
      .select('id')
      .eq('journey_id', created.data.id)
      .eq('month_index', 1)
      .single();
    if (first.error) throw first.error;
    stationId = first.data.id;
  } else if (journey.station.skillId === skillId) {
    if (journey.station.challenge === challenge) return;
    const { error } = await supabase
      .from('stations')
      .update({ challenge })
      .eq('id', journey.station.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from('stations')
    .update({
      skill_id: skillId,
      challenge,
      metric_type: null,
      target: null,
      unit_id: null,
      conditions: [],
      audience_size: null,
    })
    .eq('id', stationId!);
  if (error) throw error;
}

export type GoalAvailability =
  | { allowed: true }
  | { allowed: false; reason: 'in_progress' | 'reached' | 'not_reached'; opens_on: string | null };

// Whether this exact goal may be set on the station (repeat and block rules, #50).
export async function checkGoal(
  stationId: string,
  skillId: string,
  goal: GoalFields,
): Promise<GoalAvailability> {
  const { data, error } = await supabase.rpc('goal_availability', {
    station_id: stationId,
    skill_id: skillId,
    metric_type: goal.metricType!,
    // The database takes null for a goal without a number or an audience.
    target: goal.target as number,
    unit_id: goal.unitId as string,
    conditions: goal.conditions,
    audience_size: goal.audienceSize as number,
  });
  if (error) throw error;
  return data as GoalAvailability;
}

// Step 2: the measurable goal and the practice plan, saved into the first station. The database
// refuses a blocked goal (23514), in case it was taken since the last check.
export async function saveGoal(stationId: string, challenge: string | null, goal: GoalFields) {
  const { error } = await supabase
    .from('stations')
    .update({
      challenge,
      metric_type: goal.metricType,
      target: goal.metricType === 'done' ? null : goal.target,
      unit_id: goal.metricType === 'done' ? null : goal.unitId,
      conditions: goal.conditions,
      audience_size: goal.conditions.includes('audience') ? goal.audienceSize : null,
      sessions_per_week: goal.sessionsPerWeek,
      minutes_per_session: goal.minutesPerSession,
    })
    .eq('id', stationId);
  if (error) throw error;
}

// Step 3: the explicit confirmation (rule 3). The database stamps the time with app_now(), refuses
// an incomplete or blocked goal (23514), and refuses everything from the 1st (P0001, the lock).
export async function confirmGoal(stationId: string) {
  const { error } = await supabase
    .from('stations')
    .update({ confirmed_at: new Date().toISOString() })
    .eq('id', stationId);
  if (error) throw error;
}
