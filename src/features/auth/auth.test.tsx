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
const selectTerms = vi.fn();
const updateProfile = vi.fn();
// The onboarding step. These tests are about sign-up and sign-in, so the story is already seen.
const selectOnboarding = vi.fn(() =>
  Promise.resolve({
    data: [
      {
        story_seen_at: '2026-11-01T00:00:00Z',
        tour_done_at: '2026-11-01T00:00:00Z',
        username: 'ana',
      },
    ],
    error: null,
  }),
);

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    // The test clock is off, as everywhere but staging.
    rpc: vi.fn(() => Promise.resolve({ data: { enabled: false, offset_seconds: 0 }, error: null })),
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      resend: vi.fn(),
      verifyOtp: vi.fn(),
      signOut: vi.fn(),
      signInWithOAuth: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
    },
    from: vi.fn((table: string) => ({
      insert,
      select: () => ({ eq: table === 'profiles' ? selectOnboarding : selectTerms }),
      update: (values: unknown) => ({
        eq: (column: string, value: unknown) => updateProfile(values, column, value),
      }),
    })),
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

function verifiedSession(metadata: Record<string, unknown> = {}) {
  return {
    user: { id: 'user-1', email_confirmed_at: '2026-10-29T00:00:00Z', user_metadata: metadata },
  } as unknown as Session;
}

beforeEach(() => {
  signedInAs(null);
  insert.mockResolvedValue({ error: null });
  selectTerms.mockResolvedValue({ data: [], error: null });
  updateProfile.mockResolvedValue({ error: null });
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
  // The code in the email (#103): typed where she signed up, whichever device read the email.
  async function signUpAndWait() {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({ data: {}, error: null } as never);
    renderAt(paths.signUp);
    await screen.findByRole('button', { name: 'Create account' });
    type('Name', 'Maya Cohen');
    type('Email', 'maya@example.com');
    type('Password', 'long enough');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByRole('heading', { name: 'Verify your email' });
  }
  const box = (n: number) => screen.getByRole('textbox', { name: `Code digit ${n}` });

  it('takes the six digits, one box after another, and confirms', async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
      data: { session: verifiedSession() },
      error: null,
    } as never);
    await signUpAndWait();
    expect(screen.getByText(/A 6-digit code was sent to/)).toBeInTheDocument();
    '482913'
      .split('')
      .forEach((digit, i) => fireEvent.change(box(i + 1), { target: { value: digit } }));
    await waitFor(() =>
      expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
        email: 'maya@example.com',
        token: '482913',
        type: 'signup',
      }),
    );
  });

  it('fills every box from a pasted code', async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
      data: { session: verifiedSession() },
      error: null,
    } as never);
    await signUpAndWait();
    fireEvent.paste(box(1), { clipboardData: { getData: () => ' 482 913 ' } });
    expect(box(6)).toHaveValue('3');
    await waitFor(() => expect(supabase.auth.verifyOtp).toHaveBeenCalled());
  });

  it('says plainly when the code does not match', async () => {
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
      data: { session: null },
      error: { code: 'otp_expired', status: 403, message: 'expired' },
    } as never);
    await signUpAndWait();
    fireEvent.paste(box(1), { clipboardData: { getData: () => '111111' } });
    expect(await screen.findByRole('alert')).toHaveTextContent("That code doesn't match.");
  });

  it('sends the link again', async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue(authError('email_not_confirmed'));
    vi.mocked(supabase.auth.resend).mockResolvedValue({ data: {}, error: null } as never);
    renderAt(paths.signIn);
    await screen.findByRole('button', { name: 'Sign in' });
    type('Email', 'maya@example.com');
    type('Password', 'secret');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Send a new code' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Sent. Check your inbox.');
    expect(supabase.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'maya@example.com',
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
  });

  it('offers sign-in to someone who already signed up, without saying who did (#112)', async () => {
    renderAt(paths.verifyEmail);
    expect(await screen.findByText(/We emailed you a code/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send a new code' })).not.toBeInTheDocument();
    expect(screen.getByText(/Already signed up before\?/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', paths.signIn);
  });
});

describe('terms acceptance', () => {
  it('is recorded on the first verified sign-in', async () => {
    signedInAs(verifiedSession({ terms_version: TERMS_VERSION }));
    renderAt(paths.home);
    await screen.findByRole('heading', { level: 1, name: 'Home' });
    await waitFor(() => expect(insert).toHaveBeenCalledWith({ terms_version: TERMS_VERSION }));
    expect(supabase.from).toHaveBeenCalledWith('terms_acceptances');
  });

  it('is not asked again once recorded', async () => {
    selectTerms.mockResolvedValue({ data: [{ terms_version: TERMS_VERSION }], error: null });
    signedInAs(verifiedSession());
    renderAt(paths.home);
    await screen.findByRole('heading', { level: 1, name: 'Home' });
    expect(selectTerms).toHaveBeenCalledWith('user_id', 'user-1');
    expect(insert).not.toHaveBeenCalled();
  });

  it('the terms page is open to signed-out visitors', async () => {
    renderAt(paths.terms);
    expect(
      await screen.findByRole('heading', { name: 'Terms of Use and Privacy Policy' }),
    ).toBeInTheDocument();
  });
});

describe('Google', () => {
  it.each([paths.signIn, paths.signUp])('continues with Google from %s', async (path) => {
    vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({ data: {}, error: null } as never);
    renderAt(path);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));
    expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    });
  });

  it('shows an error when Google cannot be reached', async () => {
    vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue(authError('unexpected'));
    renderAt(paths.signIn);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
  });
});

describe('complete account', () => {
  it('sends a new Google user to accept the terms before the app', async () => {
    signedInAs(verifiedSession({ full_name: 'Maya Cohen' }));
    const router = renderAt(paths.home);
    expect(await screen.findByRole('heading', { name: 'One last step' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.completeAccount);
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
  });

  it('requires the terms checkbox', async () => {
    signedInAs(verifiedSession());
    renderAt(paths.completeAccount);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Agree to the terms to continue')).toBeInTheDocument();
    expect(insert).not.toHaveBeenCalled();
  });

  it('records the terms and the browser language and time zone for a new account', async () => {
    signedInAs(verifiedSession());
    renderAt(paths.completeAccount);
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument();
    expect(insert).toHaveBeenCalledWith({ terms_version: TERMS_VERSION });
    expect(updateProfile).toHaveBeenCalledWith(
      { language: 'en', time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      'id',
      'user-1',
    );
  });

  it('keeps the time zone of an existing account when the terms change', async () => {
    selectTerms.mockResolvedValue({ data: [{ terms_version: 'older' }], error: null });
    signedInAs(verifiedSession());
    renderAt(paths.completeAccount);
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument();
    expect(insert).toHaveBeenCalledWith({ terms_version: TERMS_VERSION });
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('shows an error and stays when saving fails', async () => {
    insert.mockResolvedValue({ error: { code: '500' } });
    signedInAs(verifiedSession());
    renderAt(paths.completeAccount);
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
  });

  it('is skipped once the terms are accepted', async () => {
    selectTerms.mockResolvedValue({ data: [{ terms_version: TERMS_VERSION }], error: null });
    signedInAs(verifiedSession());
    const router = renderAt(paths.completeAccount);
    await screen.findByRole('heading', { level: 1, name: 'Home' });
    expect(router.state.location.pathname).toBe(paths.home);
  });
});

describe('forgot password', () => {
  it('is linked from sign-in', async () => {
    renderAt(paths.signIn);
    expect(await screen.findByRole('link', { name: 'Forgot your password?' })).toHaveAttribute(
      'href',
      paths.forgotPassword,
    );
  });

  it('checks the address before calling Supabase', async () => {
    renderAt(paths.forgotPassword);
    fireEvent.click(await screen.findByRole('button', { name: 'Send link' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it('sends the link and says so without revealing whether the account exists', async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
      data: {},
      error: null,
    } as never);
    renderAt(paths.forgotPassword);
    await screen.findByRole('button', { name: 'Send link' });
    type('Email', 'Maya@Example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'If there is an account for maya@example.com',
    );
    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('maya@example.com', {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });

  it('explains a rate limit', async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue(
      authError('over_email_send_rate_limit'),
    );
    renderAt(paths.forgotPassword);
    await screen.findByRole('button', { name: 'Send link' });
    type('Email', 'maya@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
  });
});

describe('reset password', () => {
  it('without a session, says the link expired and offers a new one', async () => {
    renderAt(paths.resetPassword);
    expect(
      await screen.findByText('This link has expired or was already used.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Send a new link' })).toHaveAttribute(
      'href',
      paths.forgotPassword,
    );
  });

  it('stays on the screen when the reset link signed the user in', async () => {
    signedInAs(verifiedSession());
    const router = renderAt(paths.resetPassword);
    expect(await screen.findByLabelText('New password')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.resetPassword);
  });

  it('checks the length, saves the new password and goes home', async () => {
    selectTerms.mockResolvedValue({ data: [{ terms_version: TERMS_VERSION }], error: null });
    vi.mocked(supabase.auth.updateUser).mockResolvedValue({ data: {}, error: null } as never);
    signedInAs(verifiedSession());
    renderAt(paths.resetPassword);
    await screen.findByLabelText('New password');

    type('New password', 'short');
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
    expect(await screen.findByText('The password needs at least 8 characters')).toBeInTheDocument();
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();

    type('New password', 'long enough');
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument();
    expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'long enough' });
  });

  it('asks for a different password when it did not change', async () => {
    vi.mocked(supabase.auth.updateUser).mockResolvedValue(authError('same_password'));
    signedInAs(verifiedSession());
    renderAt(paths.resetPassword);
    await screen.findByLabelText('New password');
    type('New password', 'long enough');
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Choose a password different from the old one.',
    );
  });
});
