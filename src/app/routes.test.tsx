import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { TERMS_VERSION } from '@/features/auth/terms';
import { supabase } from '@/shared/lib/supabase';
import { paths } from './paths';
import { AppProviders } from './providers';
import { routes } from './routes';

type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;
let emitAuthChange: AuthListener = () => {};
// Versions of the terms the signed-in user accepted (read by the RequireAuth guard).
let acceptedTerms: { terms_version: string }[] = [];
// When the signed-in user finished the inspiration story (read by the same guard).
let storySeenAt: string | null = '2026-11-01T00:00:00Z';
// When the tour was finished, and the username chosen on the profile step.
let tourDoneAt: string | null = '2026-11-01T00:00:00Z';
let username: string | null = 'ana';

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    // The test clock is off, as everywhere but staging.
    rpc: vi.fn(() => Promise.resolve({ data: { enabled: false, offset_seconds: 0 }, error: null })),
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn((listener: AuthListener) => {
        emitAuthChange = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      signOut: vi.fn(),
    },
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () =>
          Promise.resolve({
            data:
              table === 'profiles'
                ? [{ story_seen_at: storySeenAt, tour_done_at: tourDoneAt, username }]
                : acceptedTerms,
            error: null,
          }),
      }),
    })),
  },
}));

function fakeSession(emailConfirmed = true) {
  return {
    user: { id: 'user-1', email_confirmed_at: emailConfirmed ? '2026-10-27T00:00:00Z' : undefined },
  } as Session;
}

function signedInAs(session: Session | null) {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

function findTitle(name: string) {
  return screen.findByRole('heading', { level: 1, name });
}

beforeEach(() => {
  signedInAs(fakeSession());
  acceptedTerms = [{ terms_version: TERMS_VERSION }];
  storySeenAt = '2026-11-01T00:00:00Z';
  tourDoneAt = '2026-11-01T00:00:00Z';
  username = 'ana';
});

describe('routes', () => {
  it.each([
    [paths.home, 'Home'],
    [paths.journey, 'Journey'],
    [paths.milestones, 'Milestones'],
    [paths.settings, 'Settings'],
    [paths.logPractice, 'Log practice'],
  ])('renders %s with its page title', async (path, title) => {
    renderAt(path);
    expect(await findTitle(title)).toBeInTheDocument();
  });

  it('renders the not-found page for unknown paths', async () => {
    renderAt('/nope');
    expect(await screen.findByTestId('not-found')).toBeInTheDocument();
  });
});

describe('access', () => {
  it('sends a signed-out user to sign-in', async () => {
    signedInAs(null);
    const router = renderAt(paths.journey);
    expect(await findTitle('Sign in')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.signIn);
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
  });

  it('sends a user with an unverified email to the verify screen', async () => {
    signedInAs(fakeSession(false));
    const router = renderAt(paths.home);
    expect(await findTitle('Verify your email')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.verifyEmail);
  });

  it('lets a signed-out user open the verify screen', async () => {
    signedInAs(null);
    renderAt(paths.verifyEmail);
    expect(await findTitle('Verify your email')).toBeInTheDocument();
  });

  it('sends a signed-in user away from sign-in to home', async () => {
    const router = renderAt(paths.signIn);
    expect(await findTitle('Home')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.home);
  });

  it('sends a new user to the inspiration story first', async () => {
    storySeenAt = null;
    const router = renderAt(paths.journey);
    expect(
      await screen.findByRole('button', { name: /^\d+\. Reveal November 2016$/ }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.story);
  });

  it('lets a user who saw the story watch it again', async () => {
    const router = renderAt(paths.story);
    expect(
      await screen.findByRole('button', { name: /^\d+\. Reveal November 2016$/ }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.story);
  });

  it('does not send a user who saw the story back to it', async () => {
    const router = renderAt(paths.journey);
    expect(await findTitle('Journey')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.journey);
  });

  it('sends a user who saw the story to the tour', async () => {
    tourDoneAt = null;
    username = null;
    const router = renderAt(paths.journey);
    expect(await findTitle('Your journey')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.tour);
  });

  it('keeps the tour before the profile step', async () => {
    tourDoneAt = null;
    username = null;
    const router = renderAt(paths.profileSetup);
    expect(await findTitle('Your journey')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.tour);
  });

  it('sends a user who finished the tour to the profile step', async () => {
    username = null;
    const router = renderAt(paths.journey);
    expect(await findTitle('Set up your profile')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.profileSetup);
  });

  it('does not show the profile step again once a username is set, and moves on to journey setup', async () => {
    const router = renderAt(paths.profileSetup);
    await waitFor(() => expect(router.state.location.pathname).not.toBe(paths.profileSetup));
    expect(router.state.location.pathname).toBe(paths.journeySetup);
  });

  it('lets a user who finished onboarding go through the tour again', async () => {
    const router = renderAt(paths.tour);
    expect(await findTitle('Your journey')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.tour);
  });

  it('signs out from settings and returns to sign-in', async () => {
    vi.mocked(supabase.auth.signOut).mockImplementation(async () => {
      emitAuthChange('SIGNED_OUT', null);
      return { error: null };
    });
    const router = renderAt(paths.settings);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    // First this device stops getting phone notifications (#73).
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' }));
    expect(await findTitle('Sign in')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.signIn);
  });
});

describe('app shell', () => {
  it('has a sidebar and a bottom bar, each with the four main destinations', async () => {
    renderAt(paths.home);
    await findTitle('Home');
    const navs = screen.getAllByRole('navigation', { name: 'Main navigation' });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      for (const name of ['Home', 'Journey', 'Milestones', 'Settings']) {
        expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
      }
    }
  });

  it('offers "log practice" in both the sidebar and the bottom bar', async () => {
    renderAt(paths.home);
    await findTitle('Home');
    const links = screen.getAllByRole('link', { name: 'Log practice' });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute('href', paths.logPractice);
  });

  it('marks only the current destination as the current page', async () => {
    renderAt(paths.journey);
    await findTitle('Journey');
    const [sidebar] = screen.getAllByRole('navigation', { name: 'Main navigation' });
    expect(within(sidebar!).getByRole('link', { name: 'Journey' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(sidebar!).getByRole('link', { name: 'Home' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('opens settings from the old profile address (no profile screen yet, 30.12)', async () => {
    const router = renderAt(paths.profile);
    await findTitle('Settings');
    expect(router.state.location.pathname).toBe(paths.settings);
  });

  it('opens a new screen at its top (pre-launch check, 31.12)', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const router = renderAt(paths.home);
    await findTitle('Home');
    scrollTo.mockClear();
    await router.navigate(paths.settings);
    await findTitle('Settings');
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 0));
    scrollTo.mockRestore();
  });

  it('keeps the language switch in settings', async () => {
    renderAt(paths.settings);
    await findTitle('Settings');
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
  });
});
