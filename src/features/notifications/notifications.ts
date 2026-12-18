import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paths } from '@/app/paths';
import { summaryPath } from '@/features/journey/monthSummary';
import { supabase } from '@/shared/lib/supabase';

// The bell (#92, decisions of 28.11). The database stores each notification's type and parameters,
// never text, so it is worded here in the user's current language. Written only by the hourly job
// (at 19:00 local time); opening the bell marks every one read.

export const NOTIFICATION_TYPES = [
  'checkin_open',
  'empty_month_7',
  'empty_month_3',
  'empty_month_1',
  'log_on_time',
  'month_summary',
  'skill_suggested',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type Notification = {
  id: string;
  type: NotificationType;
  params: Record<string, unknown>;
  createdAt: string;
  readAt: string | null;
};

// The list shows the latest ones; older ones are deleted after 90 days anyway.
export const LIST_LIMIT = 50;

export const notificationsRoot = ['notifications'] as const;

function isType(value: string): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

export function useNotifications(userId: string | undefined) {
  return useQuery({
    queryKey: [...notificationsRoot, userId],
    enabled: Boolean(userId),
    // New ones arrive at most once an hour: a minute's staleness, and a look on coming back.
    staleTime: 60_000,
    refetchOnWindowFocus: 'always',
    queryFn: async (): Promise<Notification[]> => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, type, params, created_at, read_at')
        .order('created_at', { ascending: false })
        .limit(LIST_LIMIT);
      if (error) throw error;
      // A type this version does not know yet (a newer job) is left out rather than shown blank.
      return data.flatMap((row) =>
        isType(row.type)
          ? [
              {
                id: row.id,
                type: row.type,
                params: (row.params ?? {}) as Record<string, unknown>,
                createdAt: row.created_at,
                readAt: row.read_at,
              },
            ]
          : [],
      );
    },
  });
}

export function unreadCount(list: Notification[] | undefined) {
  return list?.filter((item) => item.readAt === null).length ?? 0;
}

// The badge: the number, "9+" above 9.
export function badgeText(count: number) {
  return count > 9 ? '9+' : String(count);
}

// Opening the bell marks everything read; the badge clears at once.
export function useMarkAllRead(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('mark_notifications_read');
      if (error) throw error;
    },
    onMutate: () => {
      const now = new Date().toISOString();
      queryClient.setQueryData<Notification[]>([...notificationsRoot, userId], (list) =>
        list?.map((item) => (item.readAt ? item : { ...item, readAt: now })),
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: notificationsRoot }),
  });
}

// Where each notification leads. The month summary carries its month's index (#120).
export function notificationLink(type: NotificationType, params: Record<string, unknown> = {}) {
  switch (type) {
    case 'month_summary':
      return typeof params.index === 'number' ? summaryPath(params.index) : paths.journey;
    case 'checkin_open':
      return paths.checkIn;
    case 'log_on_time':
      return paths.logPractice;
    case 'skill_suggested':
      return paths.admin;
    default:
      // An empty month: straight to choosing its challenge (#94, #119).
      return paths.journeySetup;
  }
}

// The month a reminder is about ("2027-01-01"), by name in the user's language.
export function monthName(params: Record<string, unknown>, language: string) {
  const month = typeof params.month === 'string' ? params.month : null;
  if (!month || !/^\d{4}-\d{2}-\d{2}$/.test(month)) return '';
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y!, m! - 1, 1)),
  );
}

// "Now", "3 hours ago", "Yesterday"; a date after a week. On its own line, so it starts capitalized.
export function whenText(createdAt: string, now: Date, language: string) {
  const ago = Math.round((now.getTime() - new Date(createdAt).getTime()) / 1000);
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  let text: string;
  if (ago < 60) text = relative.format(0, 'second');
  else if (ago < 3600) text = relative.format(-Math.floor(ago / 60), 'minute');
  else if (ago < 86400) text = relative.format(-Math.floor(ago / 3600), 'hour');
  else if (ago < 7 * 86400) text = relative.format(-Math.floor(ago / 86400), 'day');
  else
    text = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(
      new Date(createdAt),
    );
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}
