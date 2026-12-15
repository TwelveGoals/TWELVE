import { useQuery } from '@tanstack/react-query';
import { generatePath } from 'react-router';
import { paths } from '@/app/paths';
import { checkinWeeksOf } from '@/domain/journey';
import { checkinRoot } from '@/features/home/home';
import { supabase } from '@/shared/lib/supabase';

// The month summary (#120, decisions of 15.12, Odelya): a page of its own for each month that has
// ended with a result, reached from home (in the first week after it), from its station on the
// journey page and from the bell.

export function summaryPath(monthIndex: number) {
  return generatePath(paths.monthSummary, { index: String(monthIndex) });
}

export type MonthCheckin = {
  weekStartsOn: string;
  // 1 (hard) to 5 (great).
  feeling: number;
  // Only the user sees them.
  helped: string | null;
  hindered: string | null;
};

// The check-ins of every week that touches the month, oldest first.
export function useMonthCheckins(userId: string | undefined, startsOn: string | undefined) {
  return useQuery({
    queryKey: [...checkinRoot, userId, 'month', startsOn],
    enabled: Boolean(userId && startsOn),
    queryFn: async (): Promise<MonthCheckin[]> => {
      const { from, to } = checkinWeeksOf(startsOn!);
      const { data, error } = await supabase
        .from('weekly_checkins')
        .select('week_starts_on, feeling, helped, hindered')
        .gte('week_starts_on', from)
        .lte('week_starts_on', to)
        .order('week_starts_on');
      if (error) throw error;
      return (data ?? []).map((row) => ({
        weekStartsOn: row.week_starts_on,
        feeling: row.feeling,
        helped: row.helped,
        hindered: row.hindered,
      }));
    },
  });
}
