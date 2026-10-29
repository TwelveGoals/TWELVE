import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppProviders } from '@/app/providers';
import { paths } from '@/app/paths';
import { routes } from '@/app/routes';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';
import { TERMS_VERSION } from './terms';

const insert = vi.fn();

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      resend: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(() => ({ insert })),
  },
}));

function signedInAs(session: Session | null) {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
}

function authError(code: string) {
  return { data: { user: null, session: null }, error: { code, message: code } } as never;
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

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  signedInAs(null);
  insert.mockResolvedValue({ error: null });
});

describe('sign-up', () => {
  it('shows a translated error for every invalid field and does not call Supabase', async () => {
    renderAt(paths.signUp);
    fireEvent.click(await screen.findByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('The password needs at least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Agree to the terms to continue')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('shows the errors in Hebrew when the app is in Hebrew', async () => {
    await i18n.changeLanguage('he');
    try {
      renderAt(paths.signUp);
      fireEvent.click(await screen.findByRole('button', { name: 'יצירת חשבון' }));
      expect(await screen.findByText('יש להזין שם')).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('signs up with the profile details and the terms version, then asks to verify', async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({ data: {}, error: null } as never);
    renderAt(paths.signUp);
    await screen.findByRole('button', { name: 'Create account' });

    type('Name', '  Maya Cohen ');
    type('Email', 'Maya@Example.com');
    type('Password', 'long enough');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
    expect(screen.getByText('maya@example.com')).toBeInTheDocument();
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'maya@example.com',
      password: 'long enough',
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: {
          full_name: 'Maya Cohen',
          language: 'en',
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          terms_version: TERMS_VERSION,
        },
      },
    });
  });

  it('explains a rate limit from Supabase', async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue(authError('over_email_send_rate_limit'));
    renderAt(paths.signUp);
    await screen.findByRole('button', { name: 'Create account' });

    type('Name', 'Maya');
    type('Email', 'maya@example.com');
    type('Password', 'long enough');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many attempts. Try again in a few minutes.',
    );
  });

  it('links to the terms and to sign-in', async () => {
    renderAt(paths.signUp);
    expect(
      await screen.findByRole('link', { name: 'Terms of Use and Privacy Policy' }),
    ).toHaveAttribute('href', paths.terms);
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', paths.signIn);
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('sign-in', () => {
  async function signIn(email: string, password: string) {
    await screen.findByRole('button', { name: 'Sign in' });
    type('Email', email);
    type('Password', password);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  }

  it('signs in with email and password', async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: {},
      error: null,
    } as never);
    renderAt(paths.signIn);
    await signIn('maya@example.com', 'secret');
    await waitFor(() =>
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'maya@example.com',
        password: 'secret',
      }),
    );
  });

  it('says when the email or password is wrong', async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue(authError('invalid_credentials'));
    renderAt(paths.signIn);
    await signIn('maya@example.com', 'wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is wrong');
  });

  it('sends an unverified user to the verify screen with her address', async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue(authError('email_not_confirmed'));
    const router = renderAt(paths.signIn);
    await signIn('maya@example.com', 'secret');
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.verifyEmail);
    expect(screen.getByText('maya@example.com')).toBeInTheDocument();
  });
});

describe('verify email', () => {
  it('sends the link again', async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue(authError('email_not_confirmed'));
    vi.mocked(supabase.auth.resend).mockResolvedValue({ data: {}, error: null } as never);
    renderAt(paths.signIn);
    await screen.findByRole('button', { name: 'Sign in' });
    type('Email', 'maya@example.com');
    type('Password', 'secret');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Send again' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Sent. Check your inbox.');
    expect(supabase.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'maya@example.com',
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
  });

  it('without an address, offers the way back to sign in', async () => {
    renderAt(paths.verifyEmail);
    expect(await screen.findByText(/We sent you a link by email/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send again' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      paths.signIn,
    );
  });
});

describe('terms acceptance', () => {
  function verifiedSession(metadata: Record<string, unknown>) {
    return {
      user: { id: 'user-1', email_confirmed_at: '2026-10-29T00:00:00Z', user_metadata: metadata },
    } as unknown as Session;
  }

  it('is recorded on the first verified sign-in', async () => {
    signedInAs(verifiedSession({ terms_version: TERMS_VERSION }));
    renderAt(paths.home);
    await screen.findByRole('heading', { level: 1, name: 'Home' });
    await waitFor(() => expect(insert).toHaveBeenCalledWith({ terms_version: TERMS_VERSION }));
    expect(supabase.from).toHaveBeenCalledWith('terms_acceptances');
  });

  it('is not recorded when sign-up did not carry a version', async () => {
    signedInAs(verifiedSession({}));
    renderAt(paths.home);
    await screen.findByRole('heading', { level: 1, name: 'Home' });
    expect(insert).not.toHaveBeenCalled();
  });

  it('the terms page is open to signed-out visitors', async () => {
    renderAt(paths.terms);
    expect(
      await screen.findByRole('heading', { name: 'Terms of Use and Privacy Policy' }),
    ).toBeInTheDocument();
  });
});
