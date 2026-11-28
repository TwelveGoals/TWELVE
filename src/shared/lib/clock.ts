import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';

// The test clock (#32). The database decides "now" (app_now()); the app follows the same shift,
// so the screens and the product rules agree. Off everywhere except staging.

export type TestClockStatus = {
  enabled: boolean;
  offsetSeconds: number;
};

const OFF: TestClockStatus = { enabled: false, offsetSeconds: 0 };

export const testClockKey = ['clock', 'status'] as const;

export function useTestClock() {
  return useQuery({
    queryKey: testClockKey,
    // The clock moves rarely and only by hand; a new page load, a minute later, or coming back to
    // the tab (after moving the clock in the SQL editor, #91) is soon enough.
    staleTime: 60_000,
    refetchOnWindowFocus: 'always',
    queryFn: async (): Promise<TestClockStatus> => {
      const { data, error } = await supabase.rpc('test_clock_status');
      if (error) throw error;
      const status = data as { enabled?: unknown; offset_seconds?: unknown } | null;
      return {
        enabled: status?.enabled === true,
        offsetSeconds: Number(status?.offset_seconds ?? 0) || 0,
      };
    },
  });
}

// "Now" as the product sees it. While the status is loading or failed, the real time.
export function appNow(status: TestClockStatus = OFF, realNow: number = Date.now()) {
  return new Date(realNow + (status.enabled ? status.offsetSeconds * 1000 : 0));
}

export function useAppNow() {
  const { data } = useTestClock();
  return () => appNow(data);
}
