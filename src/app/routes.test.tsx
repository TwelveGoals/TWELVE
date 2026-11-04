import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
    from: vi.fn(() => ({
      select: () => ({ eq: () => Promise.resolve({ data: acceptedTerms, error: null }) }),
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
});

describe('routes', () => {
  it.each([
    [paths.home, 'Home'],
    [paths.journey, 'Journey'],
    [paths.milestones, 'Milestones'],
    [paths.profile, 'Profile'],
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

  it('signs out from settings and returns to sign-in', async () => {
    vi.mocked(supabase.auth.signOut).mockImplementation(async () => {
      emitAuthChange('SIGNED_OUT', null);
      return { error: null };
    });
    const router = renderAt(paths.settings);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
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
      for (const name of ['Home', 'Journey', 'Milestones', 'Profile']) {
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

  it('reaches settings from the profile page, for mobile where the sidebar is hidden', async () => {
    renderAt(paths.profile);
    await findTitle('Profile');
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      paths.settings,
    );
  });

  it('keeps the language switch in settings', async () => {
    renderAt(paths.settings);
    await findTitle('Settings');
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
  });
});
