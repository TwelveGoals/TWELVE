import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { PUSH_KINDS, type PushKind } from '@/features/notifications/push';
import type { Language } from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

// Settings (#121, decisions of 15.12, Miri): each choice is saved the moment it is made, with a
// small "Saved". Light or dark is saved by its own sync (themeSync), the form of address by
// addressSync; this file holds the profile card's details, privacy and the language.

export type SettingsProfile = {
  username: string | null;
  isPrivate: boolean;
  // Which notifications also go to the phone (#73).
  pushKinds: PushKind[];
};

export function settingsKey(userId: string | undefined) {
  return ['profile', userId, 'settings'] as const;
}

export function useSettingsProfile(session: Session | null | undefined) {
  const userId = session?.user.id;
  return useQuery({
    queryKey: settingsKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<SettingsProfile> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('username, is_private, push_types')
        .eq('id', userId!);
      if (error) throw error;
      const kinds = data[0]?.push_types ?? ['reminders'];
      return {
        username: data[0]?.username ?? null,
        isPrivate: data[0]?.is_private ?? true,
        pushKinds: PUSH_KINDS.filter((kind) => kinds.includes(kind)),
      };
    },
  });
}

export async function savePrivacy(queryClient: QueryClient, userId: string, isPrivate: boolean) {
  const { error } = await supabase
    .from('profiles')
    .update({ is_private: isPrivate })
    .eq('id', userId);
  if (error) throw error;
  queryClient.setQueryData<SettingsProfile>(
    settingsKey(userId),
    (profile) => profile && { ...profile, isPrivate },
  );
}

export function setPushKinds(queryClient: QueryClient, userId: string, pushKinds: PushKind[]) {
  queryClient.setQueryData<SettingsProfile>(
    settingsKey(userId),
    (profile) => profile && { ...profile, pushKinds },
  );
}

// The language also goes to the profile, so messages sent from the server (emails, phone
// notifications) can use it. The screen itself already switched.
export async function saveLanguage(userId: string, language: Language) {
  const { error } = await supabase.from('profiles').update({ language }).eq('id', userId);
  if (error) throw error;
}
