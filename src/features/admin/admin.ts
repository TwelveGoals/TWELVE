import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { libraryKey } from '@/features/journey/journeySetup';
import { supabase } from '@/shared/lib/supabase';

// The admin screen (#123, decisions of 18.12, Miri and Odelya; rules 9 and 10). Admins publish,
// reject or merge users' suggestions, edit and hide library skills, and read feedback.
// The database enforces who may do what (RLS) and that a published skill exists in both languages.

export const adminRoot = ['admin'] as const;

export function useIsAdmin(session: Session | null | undefined) {
  const userId = session?.user.id;
  return useQuery({
    queryKey: [...adminRoot, 'is', userId],
    enabled: Boolean(userId),
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_admin');
      if (error) throw error;
      return data;
    },
  });
}

export const METRICS = [
  'time',
  'count',
  'duration',
  'distance',
  'score',
  'weight',
  'pace',
  'streak',
  'done',
] as const;
export type Metric = (typeof METRICS)[number];

export type AdminSkill = {
  id: string;
  code: string | null;
  categoryId: string;
  nameHe: string;
  nameEn: string;
  descriptionHe: string;
  descriptionEn: string;
  metric: Metric | null;
  target: number | null;
  unitId: string | null;
  isLight: boolean;
  status: 'published' | 'pending' | 'rejected' | 'merged' | 'hidden';
  suggestedBy: string | null;
  createdAt: string;
};

export type AdminFeedback = {
  id: string;
  kind: 'bug' | 'idea' | 'other';
  message: string;
  route: string | null;
  language: string;
  createdAt: string;
  handledAt: string | null;
};

export type AdminData = {
  categories: { id: string; code: string; name_he: string; name_en: string }[];
  units: { id: string; code: string; metric_type: string; name_he: string; name_en: string }[];
  skills: AdminSkill[];
  feedback: AdminFeedback[];
};

export function useAdminData(enabled: boolean) {
  return useQuery({
    queryKey: [...adminRoot, 'data'],
    enabled,
    queryFn: async (): Promise<AdminData> => {
      const [categories, units, skills, feedback] = await Promise.all([
        supabase.from('skill_categories').select('id, code, name_he, name_en').order('sort_order'),
        supabase
          .from('units')
          .select('id, code, metric_type, name_he, name_en')
          .order('sort_order'),
        supabase
          .from('skills')
          .select(
            'id, code, category_id, name_he, name_en, description_he, description_en, default_metric_type, default_target, default_unit_id, is_light, status, suggested_by, created_at',
          )
          .order('created_at'),
        supabase
          .from('feedback')
          .select('id, kind, message, route, language, created_at, handled_at')
          .order('created_at', { ascending: false }),
      ]);
      if (categories.error) throw categories.error;
      if (units.error) throw units.error;
      if (skills.error) throw skills.error;
      if (feedback.error) throw feedback.error;
      return {
        categories: categories.data,
        units: units.data,
        skills: skills.data.map((s) => ({
          id: s.id,
          code: s.code,
          categoryId: s.category_id,
          nameHe: s.name_he ?? '',
          nameEn: s.name_en ?? '',
          descriptionHe: s.description_he ?? '',
          descriptionEn: s.description_en ?? '',
          metric: (s.default_metric_type as Metric | null) ?? null,
          target: s.default_target,
          unitId: s.default_unit_id,
          isLight: s.is_light,
          status: s.status as AdminSkill['status'],
          suggestedBy: s.suggested_by,
          createdAt: s.created_at,
        })),
        feedback: feedback.data.map((f) => ({
          id: f.id,
          kind: f.kind as AdminFeedback['kind'],
          message: f.message,
          route: f.route,
          language: f.language,
          createdAt: f.created_at,
          handledAt: f.handled_at,
        })),
      };
    },
  });
}

// What still blocks publishing (rule 9): both names and descriptions, and a default goal.
export type Missing = 'nameHe' | 'nameEn' | 'descriptionHe' | 'descriptionEn' | 'goal';

export function missingForPublish(skill: AdminSkill): Missing[] {
  const missing: Missing[] = [];
  if (!skill.nameHe.trim()) missing.push('nameHe');
  if (!skill.nameEn.trim()) missing.push('nameEn');
  if (!skill.descriptionHe.trim()) missing.push('descriptionHe');
  if (!skill.descriptionEn.trim()) missing.push('descriptionEn');
  if (!skill.metric) missing.push('goal');
  else if (skill.metric !== 'done' && (!skill.target || skill.target <= 0 || !skill.unitId))
    missing.push('goal');
  return missing;
}

function columns(skill: AdminSkill) {
  const text = (value: string) => value.trim() || null;
  const done = skill.metric === 'done' || !skill.metric;
  return {
    category_id: skill.categoryId,
    name_he: text(skill.nameHe),
    name_en: text(skill.nameEn),
    description_he: text(skill.descriptionHe),
    description_en: text(skill.descriptionEn),
    default_metric_type: skill.metric,
    default_target: done ? null : skill.target,
    default_unit_id: done ? null : skill.unitId,
    is_light: skill.isLight,
  };
}

export type SkillAction =
  | { kind: 'save'; skill: AdminSkill }
  | { kind: 'publish'; skill: AdminSkill }
  | { kind: 'reject'; skill: AdminSkill }
  | { kind: 'merge'; skill: AdminSkill; into: string }
  | { kind: 'hide'; skill: AdminSkill }
  | { kind: 'show'; skill: AdminSkill };

export function useSkillAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (action: SkillAction) => {
      const update =
        action.kind === 'save'
          ? columns(action.skill)
          : action.kind === 'publish' || action.kind === 'show'
            ? { ...columns(action.skill), status: 'published' }
            : action.kind === 'reject'
              ? { status: 'rejected' }
              : action.kind === 'hide'
                ? { status: 'hidden' }
                : { status: 'merged', merged_into: action.into };
      const { error } = await supabase.from('skills').update(update).eq('id', action.skill.id);
      if (error) throw error;
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: adminRoot });
      await queryClient.invalidateQueries({ queryKey: libraryKey });
    },
  });
}

export function useMarkFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, handled }: { id: string; handled: boolean }) => {
      const { error } = await supabase
        .from('feedback')
        .update({ handled_at: handled ? new Date().toISOString() : null })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: ({ id, handled }) => {
      queryClient.setQueryData<AdminData>([...adminRoot, 'data'], (data) =>
        data
          ? {
              ...data,
              feedback: data.feedback.map((f) =>
                f.id === id ? { ...f, handledAt: handled ? new Date().toISOString() : null } : f,
              ),
            }
          : data,
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: adminRoot }),
  });
}

// The queue: pending suggestions, oldest first; "later" sends one to the end for this visit.
export function queueOf(skills: AdminSkill[], later: string[]) {
  const pending = skills.filter((s) => s.status === 'pending');
  const rank = (s: AdminSkill) => later.indexOf(s.id);
  return [...pending].sort((a, b) => rank(a) - rank(b));
}
