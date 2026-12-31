import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import i18n, { setAddress } from '@/shared/lib/i18n';
import { SettingsPage } from './SettingsPage';

// Like Supabase, an update is sent only when awaited.
const sent: unknown[] = [];

vi.mock('@/features/auth/session', () => ({
  useSession: () => ({
    data: { user: { id: 'u-1', email_confirmed_at: '2026-11-01T00:00:00Z' } },
  }),
}));

vi.mock('@/shared/lib/clock', () => ({
  useAppNow: () => () => new Date('2027-03-03T10:00:00Z'),
}));

vi.mock('@/features/journey/journeySetup', () => ({
  useJourneyStatus: () => ({ data: { timeZone: 'UTC' } }),
}));

vi.mock('@/features/journey/journeyTimeline', () => ({
  useJourneyTimeline: () => ({
    data: Array.from({ length: 12 }, (_, i) => ({
      id: `s-${i + 1}`,
      monthIndex: i + 1,
      startsOn: `2027-${String(i + 2).padStart(2, '0')}-01`.replace('2027-13', '2028-01'),
      skillId: null,
      confirmedAt: null,
      result: i === 0 ? 'reached' : null,
    })),
  }),
}));

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: () => ({
        eq: () =>
          Promise.resolve({
            data: [
              { username: 'maya', is_private: true, addressed_as: null, push_types: ['reminders'] },
            ],
            error: null,
          }),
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

function renderSettings() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  sent.length = 0;
  await i18n.changeLanguage('en');
});

afterEach(async () => {
  await setAddress(null);
  localStorage.clear();
});

describe('settings (#121)', () => {
  it('shows the name in the ring and where the journey stands', async () => {
    renderSettings();
    expect(await screen.findByText('maya')).toBeInTheDocument();
    expect(screen.getByText('Month 2 of 12')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Every notification arrives in the bell. They can also come to this device.',
      ),
    ).toBeInTheDocument();
    // jsdom has no push: the switch stays, with the reason (#73).
    expect(
      await screen.findByRole('switch', { name: /Notifications on this device/ }),
    ).toHaveAccessibleDescription(/This browser can't show notifications/);
  });

  it('changes the form of address at once, with a bubble that says how it sounds', async () => {
    renderSettings();
    const male = await screen.findByRole('button', { name: 'Masculine' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Neutral' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    fireEvent.click(male);
    await waitFor(() => expect(sent).toEqual([{ addressed_as: 'male' }]));
    // The invite card (in settings from 30.12) has a status line of its own, empty until it copies.
    await waitFor(() =>
      expect(screen.getAllByRole('status').some((s) => s.textContent === 'Saved')).toBe(true),
    );
    expect(male).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('אתה מוכן?')).toBeInTheDocument();
  });

  it('makes the profile public', async () => {
    renderSettings();
    const isPublic = await screen.findByRole('radio', { name: /Public/ });
    await waitFor(() => expect(screen.getByRole('radio', { name: /Private/ })).toBeChecked());
    fireEvent.click(isPublic);
    await waitFor(() => expect(sent).toEqual([{ is_private: false }]));
    await waitFor(() => expect(isPublic).toBeChecked());
  });

  it('keeps the language in the profile too', async () => {
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'עברית' }));
    await waitFor(() => expect(sent).toEqual([{ language: 'he' }]));
    expect(i18n.language).toBe('he');
  });
});
