import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

// Account deletion (#122): closed at once from settings, then only the restore screen; one tap
// restores it within 14 days.

let profile: Record<string, unknown>;

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn((name: string) => {
      if (name === 'close_account') {
        profile.closed_at = '2027-03-03T10:00:00Z';
        return Promise.resolve({ data: '2027-03-17T10:00:00Z', error: null });
      }
      if (name === 'restore_account') {
        const open = Boolean(profile.closed_at);
        profile.closed_at = null;
        return Promise.resolve({ data: open, error: null });
      }
      return Promise.resolve({ data: { enabled: false, offset_seconds: 0 }, error: null });
    }),
    auth: {
      getSession: vi.fn(),
      signOut: vi.fn(() => Promise.resolve({ error: null })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn((table: string) => {
      const builder: Record<string, unknown> = {};
      for (const method of ['select', 'order', 'in', 'eq', 'limit', 'gte', 'lte'])
        builder[method] = () => builder;
      builder.update = () => builder;
      builder.then = (resolve: (value: unknown) => unknown) => {
        const rows: Record<string, unknown[]> = {
          profiles: [profile],
          terms_acceptances: [{ terms_version: TERMS_VERSION }],
          journeys: [],
          notifications: [],
        };
        return Promise.resolve({ data: rows[table] ?? [], error: null }).then(resolve);
      };
      return builder;
    }),
  },
}));

function renderAt(path: string) {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(supabase.rpc).mockClear();
  vi.mocked(supabase.auth.signOut).mockClear();
  profile = {
    story_seen_at: '2026-11-01T00:00:00Z',
    tour_done_at: '2026-11-01T00:00:00Z',
    username: 'maya',
    is_private: true,
    addressed_as: null,
    time_zone: 'UTC',
    closed_at: null,
  };
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-03T10:00:00Z'));
});

afterEach(async () => {
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

describe('closing an account (#122)', () => {
  it('asks first, says until when it can be restored, then closes it', async () => {
    const router = renderAt('/settings');
    fireEvent.click(await screen.findByRole('button', { name: 'Close my account' }));
    const panel = screen.getByRole('group', { name: 'Close your account?' });
    expect(panel).toHaveTextContent('on March 17 everything is permanently deleted');
    expect(panel).toHaveTextContent('Until March 17 you can sign in and restore it.');

    // Cancel closes the question and nothing is sent.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(supabase.rpc).not.toHaveBeenCalledWith('close_account');

    fireEvent.click(screen.getByRole('button', { name: 'Close my account' }));
    const confirm = screen.getAllByRole('button', { name: 'Close my account' }).at(-1)!;
    fireEvent.click(confirm);
    await waitFor(() => expect(router.state.location.pathname).toBe('/account-closed'));
    expect(supabase.rpc).toHaveBeenCalledWith('close_account');
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
    expect(
      await screen.findByText(
        'Everything will be permanently deleted on March 17. Until then you can restore it, just as it was.',
      ),
    ).toBeInTheDocument();
  });

  it('shows a closed account only the restore screen', async () => {
    profile.closed_at = '2027-03-01T08:00:00Z';
    const router = renderAt('/journey');
    expect(
      await screen.findByRole('heading', { name: 'Your account is closed' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/account-closed');
    expect(screen.getByText(/deleted on March 15/)).toBeInTheDocument();
  });

  it('restores it with one tap, and goes home', async () => {
    profile.closed_at = '2027-03-01T08:00:00Z';
    const router = renderAt('/account-closed');
    fireEvent.click(await screen.findByRole('button', { name: 'Restore my account' }));
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/account-closed'));
    expect(supabase.rpc).toHaveBeenCalledWith('restore_account');
  });

  it('after 14 days, leaves only signing out', async () => {
    profile.closed_at = '2027-02-15T08:00:00Z';
    renderAt('/account-closed');
    expect(
      await screen.findByText(
        'The 14 days to restore this account have passed, and it is being deleted.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Restore my account' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('sends an open account away from the restore screen', async () => {
    const router = renderAt('/account-closed');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});
