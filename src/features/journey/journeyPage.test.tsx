import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from '@/app/paths';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

let rows: Record<string, unknown[]>;

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    // The test clock is off, as everywhere but staging.
    rpc: vi.fn(() => Promise.resolve({ data: { enabled: false, offset_seconds: 0 }, error: null })),
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn((table: string) => {
      const builder: Record<string, unknown> = {};
      for (const method of ['select', 'order', 'in', 'eq', 'limit'])
        builder[method] = () => builder;
      builder.then = (resolve: (value: unknown) => unknown) =>
        resolve({ data: rows[table] ?? [], error: null });
      return builder;
    }),
  },
}));

// December: running 5 km within 25 minutes, in one go. January: a skill chosen, no goal yet.
// February to November: nothing chosen.
const month = (index: number, over: object = {}) => {
  const date = new Date(Date.UTC(2026, 11 + index - 1, 1)).toISOString().slice(0, 10);
  return {
    id: `st-${index}`,
    month_index: index,
    starts_on: date,
    skill_id: null,
    challenge: null,
    confirmed_at: null,
    result: null,
    metric_type: null,
    target: null,
    unit_id: null,
    conditions: [],
    audience_size: null,
    sessions_per_week: null,
    minutes_per_session: null,
    ...over,
  };
};
const december = {
  skill_id: 's-running',
  challenge: 'Run 5 km',
  confirmed_at: '2026-11-20T10:00:00Z',
  metric_type: 'time',
  target: 25,
  unit_id: 'u-minutes',
  conditions: ['one_go'],
  sessions_per_week: 5,
  minutes_per_session: 30,
};

const log = (day: string, value: number | null, note: string | null = null) => ({
  id: `log-${day}`,
  practiced_on: day,
  minutes: 30,
  value,
  done: false,
  conditions_met: value != null ? ['one_go'] : [],
  note,
  created_at: `${day}T18:00:00Z`,
});

function seed(stations = [month(1, december), month(2, { skill_id: 's-running' })]) {
  const all = [...stations];
  for (let i = all.length + 1; i <= 12; i++) all.push(month(i));
  rows = {
    terms_acceptances: [{ terms_version: TERMS_VERSION }],
    profiles: [
      {
        story_seen_at: '2026-11-01T00:00:00Z',
        tour_done_at: '2026-11-01T00:00:00Z',
        username: 'ana',
        time_zone: 'Asia/Jerusalem',
      },
    ],
    skill_categories: [
      { id: 'c-outdoor', code: 'outdoor_sports', name_he: 'ספורט בחוץ', name_en: 'Outdoor sports' },
    ],
    skills: [
      {
        id: 's-running',
        category_id: 'c-outdoor',
        name_en: 'Running',
        name_he: 'ריצה',
        description_en: 'Run 5 km',
        description_he: 'ריצת 5 ק״מ',
        default_metric_type: 'time',
        default_target: 25,
        default_unit_id: 'u-minutes',
        status: 'published',
        suggested_by: null,
      },
    ],
    units: [
      {
        id: 'u-minutes',
        code: 'minutes',
        metric_type: 'time',
        name_en: 'minutes',
        name_he: 'דקות',
        lower_is_harder: true,
      },
    ],
    journeys: [{ id: 'j-1', starts_on: '2026-12-01', stations: all }],
    practice_logs: [
      log('2026-12-02', 31),
      log('2026-12-05', 28.5, 'Windy, but I kept going.'),
      log('2026-12-07', null),
    ],
  };
}

function renderJourney() {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  const router = createMemoryRouter(routes, { initialEntries: [paths.journey] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

const at = (iso: string) => vi.setSystemTime(new Date(iso));
// Renders the page and waits for the 12 months.
const stations = (name = 'The 12 months') => {
  renderJourney();
  return screen.findByRole('region', { name });
};

beforeEach(() => {
  seed();
  vi.useFakeTimers({ toFake: ['Date'] });
  // Wednesday 9 December 2026, noon in Jerusalem.
  at('2026-12-09T10:00:00Z');
});

afterEach(async () => {
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

describe('the journey page (#72)', () => {
  it('shows the 12 months, this month opened', async () => {
    const list = await stations();
    expect(within(list).getAllByRole('button')).toHaveLength(12);
    expect(within(list).getByRole('button', { name: /^Dec\b.*, This month$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(list).getByRole('button', { name: /^Jan\b.*, Planned$/ })).toBeInTheDocument();
    expect(
      within(list).getByRole('button', { name: /^Feb\b.*, Not chosen yet$/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('0 months done · 0 goals reached')).toBeInTheDocument();
  });

  it('says what the month opened stands at', async () => {
    renderJourney();
    expect(await screen.findByRole('heading', { level: 2, name: 'Running' })).toBeInTheDocument();
    expect(screen.getByText('Month 1 · December 2026')).toBeInTheDocument();
    expect(screen.getByText('Run 5 km · within 25 minutes · in one go')).toBeInTheDocument();
    expect(screen.getByText('In progress. Every session counts.')).toBeInTheDocument();
    // The month's numbers: 3 sessions, the best 28:30.
    const sessions = (await screen.findByText('Sessions')).closest('div')!;
    expect(within(sessions).getByText('3')).toBeInTheDocument();
    expect(within(screen.getByText('Best').closest('div')!).getByText('28:30')).toBeInTheDocument();
  });

  it('opens today on the calendar, and any past day with its sessions and note', async () => {
    renderJourney();
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Wednesday, December 9' }),
    ).toBeInTheDocument();
    expect(screen.getByText('No session on this day.')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: 'December 5: 1 session' }));
    expect(
      screen.getByRole('heading', { level: 3, name: 'Saturday, December 5' }),
    ).toBeInTheDocument();
    expect(screen.getByText('30 min')).toBeInTheDocument();
    expect(screen.getAllByText('28:30').length).toBeGreaterThan(1);
    expect(screen.getByText('in one go')).toBeInTheDocument();
    expect(screen.getByText('Your note, only you see it')).toBeInTheDocument();
    expect(screen.getByText('Windy, but I kept going.')).toBeInTheDocument();
    // Days still to come cannot be opened.
    expect(screen.queryByRole('button', { name: /December 10:/ })).not.toBeInTheDocument();
  });

  it('a future month without a challenge says it is chosen later', async () => {
    fireEvent.click(
      within(await stations()).getByRole('button', { name: /^Feb\b.*, Not chosen yet$/ }),
    );
    expect(screen.getByText('The challenge for this month is chosen later.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /February 1:/ })).not.toBeInTheDocument();
  });

  it('an empty month is said plainly, and a reached one is marked', async () => {
    seed([month(1, { ...december, result: 'reached' }), month(2, { skill_id: 's-running' })]);
    at('2027-01-05T10:00:00Z');
    const list = await stations();
    expect(within(list).getByRole('button', { name: /^Dec\b.*, Reached$/ })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /^Jan\b.*, Empty month$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.getByText('January stays an empty month: the goal was not confirmed by the 1st.'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 month done · 1 goal reached')).toBeInTheDocument();
  });

  it('without a journey, leads to setting one up', async () => {
    rows = { ...rows, journeys: [] };
    renderJourney();
    expect(await screen.findByText('There is no journey yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set up your journey' })).toHaveAttribute(
      'href',
      paths.journeySetup,
    );
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    const list = await stations('12 החודשים');
    expect(within(list).getByRole('button', { name: /^דצמ.*, החודש$/ })).toBeInTheDocument();
    expect(screen.getByText('בתהליך. כל אימון נחשב.')).toBeInTheDocument();
  });
});
