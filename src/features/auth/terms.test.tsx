import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import i18n from '@/shared/lib/i18n';
import { TermsPage } from './TermsPage';
import { TERMS_VERSION } from './terms';

// terms.ts reads acceptances through Supabase; this page needs none of it (and CI has no keys).
vi.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

describe('the terms page (#100)', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('shows the published launch version, both parts and every section', () => {
    expect(TERMS_VERSION).toBe('launch-2026-12');
    render(<TermsPage />, { wrapper: MemoryRouter });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Terms of Use and Privacy Policy',
    );
    expect(screen.getByText('Last updated: December 31, 2026')).toBeInTheDocument();
    const terms = screen.getByRole('region', { name: 'Terms of use' });
    const privacy = screen.getByRole('region', { name: 'Privacy policy' });
    expect(within(terms).getAllByRole('heading', { level: 3 })).toHaveLength(12);
    expect(within(privacy).getAllByRole('heading', { level: 3 })).toHaveLength(8);
    expect(within(privacy).getByText(/^Sentry: reports of errors/)).toBeInTheDocument();
    // Miri's review of 3.12: feedback reaches us, Resend's servers, the bell's 90 days.
    expect(within(privacy).getByText(/Feedback reaches only us\./)).toBeInTheDocument();
    expect(within(privacy).getByText(/^Resend: .*in the US\.$/)).toBeInTheDocument();
    expect(
      within(privacy).getByText(/Bell notifications are deleted after 90 days\./),
    ).toBeInTheDocument();
    expect(within(privacy).getByText(/^Sentry: .*\(Germany\)\.$/)).toBeInTheDocument();
  });

  it('links the contact address, and names no one else and no minimum age', () => {
    render(<TermsPage />, { wrapper: MemoryRouter });
    const links = screen.getAllByRole('link', { name: 'team@twelvegoals.app' });
    expect(links.length).toBeGreaterThanOrEqual(3);
    expect(links[0]).toHaveAttribute('href', 'mailto:team@twelvegoals.app');
    expect(document.body).not.toHaveTextContent(/Deutsch|Month to Master|aged/);
  });

  it('reads the same sections in Hebrew', async () => {
    await i18n.changeLanguage('he');
    render(<TermsPage />, { wrapper: MemoryRouter });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'תנאי השימוש ומדיניות הפרטיות',
    );
    expect(screen.getByRole('region', { name: 'תנאי שימוש' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'מדיניות פרטיות' })).toBeInTheDocument();
  });
});
