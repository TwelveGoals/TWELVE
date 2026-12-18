import type { Session } from '@supabase/supabase-js';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { supabase } from '@/shared/lib/supabase';

// Account deletion (#122, decisions of 17.12, Odelya; rule 11). Closing is at once: the app then
// shows only the restore screen. Restoring is one tap after signing in, within 14 days; signing in
// alone does not restore. The database deletes everything 14 days after closing (hourly job).

export const DELETION_DAYS = 14;

// When the account was closed and when it will be deleted, or null for an open account.
export type ClosedAccount = { closedAt: string; deleteOn: string } | null;

export function closedKey(userId: string | undefined) {
  return ['profile', userId, 'closed'] as const;
}

export function deletionDate(closedAt: string) {
  return new Date(new Date(closedAt).getTime() + DELETION_DAYS * 86_400_000).toISOString();
}

export function useClosedAccount(session: Session | null | undefined) {
  const userId = session?.user.id;
  return useQuery({
    queryKey: closedKey(userId),
    enabled: Boolean(userId && session?.user.email_confirmed_at),
    staleTime: Infinity,
    queryFn: async (): Promise<ClosedAccount> => {
      const { data, error } = await supabase.from('profiles').select('closed_at').eq('id', userId!);
      if (error) throw error;
      const closedAt = data[0]?.closed_at ?? null;
      return closedAt ? { closedAt, deleteOn: deletionDate(closedAt) } : null;
    },
  });
}

// Closes the account and signs out every other device; this one moves to the restore screen.
export async function closeAccount(queryClient: QueryClient, userId: string) {
  const { error } = await supabase.rpc('close_account');
  if (error) throw error;
  await supabase.auth.signOut({ scope: 'others' });
  await queryClient.invalidateQueries({ queryKey: closedKey(userId) });
}

// True when restored; false when its 14 days have passed.
export async function restoreAccount(queryClient: QueryClient, userId: string) {
  const { data, error } = await supabase.rpc('restore_account');
  if (error) throw error;
  await queryClient.invalidateQueries({ queryKey: closedKey(userId) });
  return Boolean(data);
}
