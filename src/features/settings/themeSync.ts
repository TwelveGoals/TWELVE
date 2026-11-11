import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSession } from '@/features/auth/session';
import { supabase } from '@/shared/lib/supabase';
import { applyTheme, onThemeChange, themeChoice, type ThemeChoice } from '@/shared/lib/theme';

// Keeps the light or dark choice in the profile, so it follows the user to every device.
// On sign-in the profile's choice wins; after that, each switch is saved to the profile.
export function useProfileThemeSync() {
  const { data: session } = useSession();
  const userId = session?.user.email_confirmed_at ? session.user.id : undefined;
  const queryClient = useQueryClient();
  const queryKey = ['profile', userId, 'theme'];

  const { data: saved } = useQuery({
    queryKey,
    enabled: Boolean(userId),
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('theme').eq('id', userId!);
      if (error) throw error;
      return (data[0]?.theme as ThemeChoice | undefined) ?? null;
    },
  });

  useEffect(() => {
    if (saved && saved !== themeChoice()) applyTheme(saved, 'profile');
  }, [saved]);

  useEffect(() => {
    if (!userId) return;
    return onThemeChange((choice, source) => {
      if (source !== 'user') return;
      queryClient.setQueryData(['profile', userId, 'theme'], choice);
      // A Supabase query runs only when awaited. A failed save only means the next device, or the
      // next sign-in, starts from the profile's earlier choice.
      void supabase
        .from('profiles')
        .update({ theme: choice })
        .eq('id', userId)
        .then(() => undefined);
    });
  }, [userId, queryClient]);
}
