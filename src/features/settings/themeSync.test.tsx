import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { applyTheme } from '@/shared/lib/theme';
import { supabase } from '@/shared/lib/supabase';
import { ThemeToggle } from '@/shared/ui/ThemeToggle';
import { useProfileThemeSync } from './themeSync';

// Like Supabase, a query here is sent only when it is awaited (then), never when it is built.
const sent: unknown[] = [];
let profileTheme = 'system';

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn(() => ({
      select: () => ({
        eq: () => Promise.resolve({ data: [{ theme: profileTheme }], error: null }),
      }),
      update: (values: unknown) => ({
        eq: () => ({
          then: (resolve: (value: unknown) => unknown) => {
            sent.push(values);
            return Promise.resolve({ error: null }).then(resolve);
          },
        }),
      }),
    })),
  },
}));

function Synced() {
  useProfileThemeSync();
  return <ThemeToggle />;
}

function renderSynced() {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Synced />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  applyTheme('system', 'profile');
  localStorage.clear();
  sent.length = 0;
  profileTheme = 'system';
});

describe('light or dark in the profile', () => {
  it('saves the switch to the profile, so it lasts after a refresh', async () => {
    renderSynced();
    // Signed in and the profile read, as after a page load.
    await waitFor(() => expect(supabase.from).toHaveBeenCalledWith('profiles'));
    fireEvent.click(await screen.findByRole('button', { name: 'Switch to dark mode' }));
    await waitFor(() => expect(sent).toEqual([{ theme: 'dark' }]));
  });

  it("takes the profile's choice on sign-in", async () => {
    profileTheme = 'dark';
    renderSynced();
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'dark'));
    expect(sent).toEqual([]);
  });
});
