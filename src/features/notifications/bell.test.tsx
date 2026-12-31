import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';
import { Bell } from './Bell';
import { badgeText, monthName, whenText } from './notifications';

let rows: unknown[] = [];

vi.mock('@/features/auth/session', () => ({
  useSession: () => ({ data: { user: { id: 'u-1' } } }),
}));

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn((name: string) =>
      Promise.resolve({
        data: name === 'mark_notifications_read' ? 2 : { enabled: false, offset_seconds: 0 },
        error: null,
      }),
    ),
    from: vi.fn(() => {
      const builder: Record<string, unknown> = {};
      for (const method of ['select', 'order', 'limit']) builder[method] = () => builder;
      builder.then = (resolve: (value: unknown) => unknown) => resolve({ data: rows, error: null });
      return builder;
    }),
  },
}));

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();

const row = (id: string, type: string, params: object, hours: number, read = false) => ({
  id,
  type,
  params,
  created_at: hoursAgo(hours),
  read_at: read ? hoursAgo(hours - 1) : null,
});

function renderBell() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Bell />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(supabase.rpc).mockClear();
  rows = [];
});

describe('the bell (#92)', () => {
  it('counts the unread ones on its badge and in its name', async () => {
    rows = [
      row('a', 'empty_month_7', { month: '2027-01-01' }, 1),
      row('b', 'checkin_open', { week: '2026-11-29' }, 5),
      row('c', 'log_on_time', { month: '2026-11-01' }, 30, true),
    ];
    renderBell();
    expect(await screen.findByRole('button', { name: 'Notifications, 2 new' })).toBeInTheDocument();
  });

  it('opens the list, worded in the user language, and marks everything read', async () => {
    rows = [
      row('a', 'empty_month_7', { month: '2027-01-01' }, 1),
      row('b', 'log_on_time', { month: '2026-11-01' }, 30, true),
    ];
    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 new' }));
    const panel = screen.getByRole('dialog', { name: 'Notifications' });
    const links = within(panel).getAllByRole('link');
    expect(links[0]).toHaveTextContent(
      'New: January starts in a week and has no goal yet. Pick a skill?',
    );
    expect(links[0]).toHaveAttribute('href', '/journey/setup');
    expect(links[1]).toHaveTextContent('November ends in 2 days.');
    expect(links[1]).not.toHaveTextContent('New:');
    expect(links[1]).toHaveAttribute('href', '/log');
    // Grouped by day: yesterday's is under Earlier.
    expect(within(panel).getByRole('heading', { name: 'Earlier' })).toBeInTheDocument();
    await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith('mark_notifications_read'));
    // The badge clears at once.
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('leads a month summary to its own page (#120)', async () => {
    rows = [row('a', 'month_summary', { month: '2026-12-01', index: 1 }, 1)];
    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 new' }));
    const link = within(screen.getByRole('dialog', { name: 'Notifications' })).getByRole('link');
    expect(link).toHaveTextContent("December's summary is ready. A look back at the month.");
    expect(link).toHaveAttribute('href', '/journey/month/1');
  });

  it('does not call the database to mark read when nothing is new', async () => {
    rows = [row('a', 'checkin_open', { week: '2026-11-29' }, 5, true)];
    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
    await screen.findByRole('dialog');
    expect(supabase.rpc).not.toHaveBeenCalledWith('mark_notifications_read');
  });

  it('says so kindly when there is nothing yet', async () => {
    renderBell();
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(await screen.findByText('All quiet here')).toBeInTheDocument();
  });

  it('closes on Escape and gives the focus back to the bell', async () => {
    renderBell();
    await act(async () => {});
    const bell = screen.getByRole('button', { name: 'Notifications' });
    fireEvent.click(bell);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bell).toHaveFocus();
  });

  it('leaves out a type this version does not know', async () => {
    rows = [row('a', 'cheer', {}, 1), row('b', 'checkin_open', { week: '2026-11-29' }, 2)];
    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 new' }));
    expect(within(screen.getByRole('dialog')).getAllByRole('link')).toHaveLength(1);
  });
});

describe('notification words', () => {
  it('shows 9+ above nine', () => {
    expect(badgeText(3)).toBe('3');
    expect(badgeText(12)).toBe('9+');
  });

  it('names the month in either language', () => {
    expect(monthName({ month: '2027-01-01' }, 'en')).toBe('January');
    expect(monthName({ month: '2027-01-01' }, 'he')).toBe('ינואר');
    expect(monthName({}, 'en')).toBe('');
  });

  it('says how long ago, then the date', () => {
    const now = new Date('2026-12-03T19:00:00Z');
    expect(whenText('2026-12-03T18:59:30Z', now, 'en')).toBe('Now');
    expect(whenText('2026-12-03T16:00:00Z', now, 'en')).toBe('3 hours ago');
    expect(whenText('2026-12-02T18:00:00Z', now, 'en')).toBe('Yesterday');
    expect(whenText('2026-11-20T18:00:00Z', now, 'en')).toBe('Nov 20');
  });

  it('has the Hebrew dual for two new', async () => {
    await i18n.changeLanguage('he');
    expect(i18n.t('bell.labelNew', { count: 2 })).toBe('התראות, 2 חדשות');
  });
});
