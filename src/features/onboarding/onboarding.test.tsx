import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from '@/app/paths';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

const updateProfile = vi.fn();
const usernameAvailable = vi.fn();
// The profile as the database returns it. A new user who just saw the story, by default.
let profile: { story_seen_at: string | null; tour_done_at: string | null; username: string | null };

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn((name: string, args?: { candidate: string }) =>
      name === 'username_available'
        ? usernameAvailable(args?.candidate)
        : // The test clock is off, as everywhere but staging.
          Promise.resolve({ data: { enabled: false, offset_seconds: 0 }, error: null }),
    ),
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () =>
          Promise.resolve({
            data: table === 'profiles' ? [profile] : [{ terms_version: TERMS_VERSION }],
            error: null,
          }),
      }),
      update: (values: unknown) => ({
        eq: (column: string, value: unknown) => updateProfile(values, column, value),
      }),
    })),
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

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  profile = { story_seen_at: '2026-11-01T00:00:00Z', tour_done_at: null, username: null };
  updateProfile.mockResolvedValue({ error: null });
  usernameAvailable.mockResolvedValue({ data: true, error: null });
});

afterEach(() => i18n.changeLanguage('en'));

describe('tour', () => {
  it('has four steps, with no skip and back from the second step', async () => {
    renderAt(paths.tour);
    expect(await title('Your journey')).toBeInTheDocument();
    expect(screen.getByLabelText('Step 1 of 4')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Watch the story again' })).toHaveAttribute(
      'href',
      paths.story,
    );

    fireEvent.click(button('Next'));
    expect(await title('A measurable goal, locked on the 1st')).toBeInTheDocument();
    fireEvent.click(button('Back'));
    expect(await title('Your journey')).toBeInTheDocument();

    for (let step = 1; step < 4; step++) fireEvent.click(button('Next'));
    expect(await title('The result comes from your logs')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  it('saves the step at the end and moves on to the profile', async () => {
    const router = renderAt(paths.tour);
    await title('Your journey');
    for (let step = 1; step < 4; step++) fireEvent.click(button('Next'));
    fireEvent.click(button('Continue'));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        { tour_done_at: expect.any(String) },
        'id',
        'user-1',
      ),
    );
    expect(await title('Set up your profile')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.profileSetup);
  });

  it('stays on the last step and shows an error when saving fails', async () => {
    updateProfile.mockResolvedValue({ error: { code: '500' } });
    renderAt(paths.tour);
    await title('Your journey');
    for (let step = 1; step < 4; step++) fireEvent.click(button('Next'));
    fireEvent.click(button('Continue'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Saving failed');
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    renderAt(paths.tour);
    expect(await title('המסע שלך')).toBeInTheDocument();
    expect(screen.getByLabelText('שלב 1 מתוך 4')).toBeInTheDocument();
  });
});

describe('profile setup', () => {
  beforeEach(() => {
    profile = { ...profile, tour_done_at: '2026-11-01T00:00:00Z' };
  });

  const usernameField = () => screen.getByLabelText('Username');

  it('preselects a private profile', async () => {
    renderAt(paths.profileSetup);
    await title('Set up your profile');
    expect(screen.getByRole('radio', { name: /^Private/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Public/ })).not.toBeChecked();
  });

  it('lowercases what is typed and drops spaces', async () => {
    renderAt(paths.profileSetup);
    await title('Set up your profile');
    fireEvent.change(usernameField(), { target: { value: 'Ana Levi' } });
    expect(usernameField()).toHaveValue('analevi');
  });

  it('says when a username is free, and when it is taken', async () => {
    renderAt(paths.profileSetup);
    await title('Set up your profile');
    fireEvent.change(usernameField(), { target: { value: 'ana.levi' } });
    expect(await screen.findByText('Available')).toBeInTheDocument();
    expect(usernameAvailable).toHaveBeenCalledWith('ana.levi');

    usernameAvailable.mockResolvedValue({ data: false, error: null });
    fireEvent.change(usernameField(), { target: { value: 'ana' } });
    expect(await screen.findByText('Taken. Try another one.')).toBeInTheDocument();
  });

  it.each([
    ['', 'Choose a username'],
    ['ab', 'At least 3 characters'],
    ['abcdefghijklmnopqrstu', 'Up to 20 characters'],
    ['ana-levi', 'Only English letters, digits, dot and underscore'],
    ['.ana', 'Start and end with a letter or digit'],
    ['ana..levi', 'No two dots in a row'],
  ])('rejects "%s" before asking the database', async (value, message) => {
    renderAt(paths.profileSetup);
    await title('Set up your profile');
    fireEvent.change(usernameField(), { target: { value } });
    fireEvent.click(button('Start my journey'));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('saves the username, the form of address and privacy, then opens journey setup', async () => {
    const router = renderAt(paths.profileSetup);
    await title('Set up your profile');
    fireEvent.change(usernameField(), { target: { value: 'ana.levi' } });
    fireEvent.click(screen.getByRole('radio', { name: /^Feminine/ }));
    fireEvent.click(screen.getByRole('radio', { name: /^Public/ }));
    fireEvent.click(button('Start my journey'));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        { username: 'ana.levi', is_private: false, addressed_as: 'female' },
        'id',
        'user-1',
      ),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journeySetup));
  });

  it('keeps neutral Hebrew unless a form of address is chosen (#95)', async () => {
    renderAt(paths.profileSetup);
    await title('Set up your profile');
    expect(screen.getByRole('radio', { name: /^Neutral/ })).toBeChecked();
    fireEvent.change(usernameField(), { target: { value: 'ana.levi' } });
    fireEvent.click(button('Start my journey'));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        { username: 'ana.levi', is_private: true, addressed_as: null },
        'id',
        'user-1',
      ),
    );
  });

  it.each([['23505'], ['23514']])(
    'says "not available" when the database refuses the name (%s)',
    async (code) => {
      updateProfile.mockResolvedValue({ error: { code } });
      renderAt(paths.profileSetup);
      await title('Set up your profile');
      fireEvent.change(usernameField(), { target: { value: 'admin' } });
      fireEvent.click(button('Start my journey'));
      expect(await screen.findByText('This username is not available')).toBeInTheDocument();
    },
  );
});
