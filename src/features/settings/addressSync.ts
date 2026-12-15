import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSession } from '@/features/auth/session';
import { isAddress, setAddress, type Address } from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

// How Hebrew addresses the user (#95), kept in the profile so it follows her to every device.
// Asked in the profile step after the tour; changed in settings. Null is neutral.

export function addressKey(userId: string | undefined) {
  return ['profile', userId, 'address'] as const;
}

// The saved choice: undefined while loading.
export function useSavedAddress() {
  const { data: session } = useSession();
  const userId = session?.user.email_confirmed_at ? session.user.id : undefined;
  return useQuery({
    queryKey: addressKey(userId),
    enabled: Boolean(userId),
    staleTime: Infinity,
    queryFn: async (): Promise<Address> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('addressed_as')
        .eq('id', userId!);
      if (error) throw error;
      const value = data[0]?.addressed_as ?? null;
      return isAddress(value) ? value : null;
    },
  });
}

export function useProfileAddressSync() {
  const { data: saved } = useSavedAddress();
  useEffect(() => {
    if (saved !== undefined) void setAddress(saved);
  }, [saved]);
}

export async function saveAddress(queryClient: QueryClient, userId: string, address: Address) {
  const { error } = await supabase
    .from('profiles')
    .update({ addressed_as: address })
    .eq('id', userId);
  if (error) throw error;
  queryClient.setQueryData(addressKey(userId), address);
  await setAddress(address);
}
