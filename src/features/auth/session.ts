import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/shared/lib/supabase';

// The session lives in the query cache (decision in #14). Supabase keeps the tokens itself;
// this only tells the screens whether someone is signed in.
export const sessionQuery = queryOptions({
  queryKey: ['auth', 'session'],
  queryFn: async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },
  staleTime: Infinity,
});

export function useSession() {
  return useQuery(sessionQuery);
}

// Keeps the cached session in step with Supabase (sign-in, sign-out, token refresh, other tabs).
export function useSessionSync(queryClient: QueryClient) {
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      queryClient.setQueryData(sessionQuery.queryKey, session);
      // No user data may outlive the session. The session query stays, so the guards see the change.
      if (event === 'SIGNED_OUT') {
        queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);
}
