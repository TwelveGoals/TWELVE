import type { Session } from '@supabase/supabase-js';
import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

// The month summary (#120): its own page, ready once the month has ended and its result is set.

let rows: Record<string, unknown[]>;

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(() => Promise.resolve({ data: { enabled: false, offset_seconds: 0 }, error: null })),
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn((table: string) => {
      const builder: Record<string, unknown> = {};
      for (const method of ['select', 'order', 'in', 'eq', 'limit', 'gte', 'lte'])
        builder[method] = () => builder;
      builder.then = (resolve: (value: unknown) => unknown) =>
        resolve({ data: rows[table] ?? [], error: null });
      return builder;
    }),
  },
}));

// Running 5 km in under 25 minutes, in one go, 5 sessions of 30 minutes a week, in December.
const december = {
  id: 'st-1',
  month_index: 1,
  starts_on: '2026-12-01',
  skill_id: 's-running',
  challenge: 'Run 5 km',
  confirmed_at: '2026-11-20T10:00:00Z',
  result: 'reached',
  metric_type: 'time',
  target: 25,
  unit_id: 'u-minutes',
  conditions: ['one_go'],
  audience_size: null,
  sessions_per_week: 5,
  minutes_per_session: 30,
};

const january = {
  ...december,
  id: 'st-2',
  month_index: 2,
  starts_on: '2027-01-01',
  result: null,
  skill_id: 's-running',
};

const log = (day: string, value: number, minutes = 30) => ({
  id: `log-${day}`,
  practiced_on: day,
  minutes,
  value,
  done: false,
  conditions_met: ['one_go'],
  note: null,
  created_at: `${day}T18:00:00Z`,
});

function seed(stations: object[]) {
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
    journeys: [{ id: 'j-1', starts_on: '2026-12-01', stations }],
    practice_logs: [log('2026-12-02', 27), log('2026-12-09', 24.5, 45), log('2026-12-16', 24)],
    weekly_checkins: [
      {
        week_starts_on: '2026-11-29',
        feeling: 4,
        helped: 'I practiced at the same time · Good music',
        hindered: null,
      },
      { week_starts_on: '2026-12-06', feeling: 2, helped: null, hindered: 'Tiredness' },
    ],
  };
}

function renderSummary(index = 1) {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  const router = createMemoryRouter(routes, { initialEntries: [`/journey/month/${index}`] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

const at = (iso: string) => vi.setSystemTime(new Date(iso));

// The numbers are read in place, as for a user who asked for less motion.
const originalMatchMedia = window.matchMedia;

beforeEach(() => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  sessionStorage.clear();
  localStorage.clear();
  seed([december, january]);
  vi.useFakeTimers({ toFake: ['Date'] });
  // Friday 1 January 2027, noon in Jerusalem.
  at('2027-01-01T10:00:00Z');
});

afterEach(async () => {
  window.matchMedia = originalMatchMedia;
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

describe('the month summary (#120)', () => {
  it('shows a reached month on the 1st: the moment, the road, the numbers and the weather', async () => {
    renderSummary();
    expect(await screen.findByRole('heading', { level: 2, name: 'Running' })).toBeInTheDocument();
    expect(screen.getByText('Month 1 · December 2026')).toBeInTheDocument();
    expect(screen.getByText('Achieved!')).toBeInTheDocument();
    // Lower is harder: the best is the lowest time.
    expect(screen.getByText('Goal 25:00 · actual 24:00')).toBeInTheDocument();

    // The road to the goal, from the first result to the best, with the day it was reached.
    const road = screen.getByRole('region', { name: 'The road to the goal' });
    expect(within(road).getByText('From 27:00 to 24:00.')).toBeInTheDocument();
    expect(within(road).getByText('The goal was reached on December 9.')).toBeInTheDocument();
    expect(
      within(road).getByRole('img', {
        name: 'From 27:00 to 24:00. Goal 25:00 The goal was reached on December 9.',
      }),
    ).toBeInTheDocument();

    // 3 sessions of 22 planned (5 a week over 31 days), 1.8 hours of 11.1, 3 days of 31.
    const stat = (name: string) => screen.getByText(name).closest('div')!;
    expect(within(stat('Sessions')).getByText('3')).toBeInTheDocument();
    expect(within(stat('Sessions')).getByText('of 22 planned')).toBeInTheDocument();
    expect(within(stat('Practice hours')).getByText('1.8')).toBeInTheDocument();
    expect(within(stat('Practice hours')).getByText('of 11.1 planned')).toBeInTheDocument();
    expect(within(stat('Days practiced')).getByText('of 31')).toBeInTheDocument();

    // The month's weather, a sky a week, with her own words.
    const weather = screen.getByRole('region', { name: "The month's weather" });
    const [skies] = within(weather).getAllByRole('list');
    expect(within(skies!).getAllByRole('listitem')).toHaveLength(2);
    expect(within(skies!).getByText('Good')).toBeInTheDocument();
    expect(
      within(weather).getAllByText('I practiced at the same time · Good music').length,
    ).toBeGreaterThan(0);
    expect(within(weather).getAllByText('Tiredness').length).toBeGreaterThan(0);

    expect(
      screen.getByText('Well done. One month, one skill, and the goal was met.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'On to January' })).toHaveAttribute('href', '/');
  });

  it("shows the month's days for a done-or-not goal", async () => {
    seed([
      { ...december, metric_type: 'done', target: null, unit_id: null, conditions: [] },
      january,
    ]);
    rows.practice_logs = [
      { ...log('2026-12-02', 1), value: null },
      { ...log('2026-12-05', 1), value: null, done: true },
    ];
    renderSummary();
    const road = await screen.findByRole('region', { name: 'The road to the goal' });
    expect(within(road).getByText('Days practiced: 2.')).toBeInTheDocument();
    expect(within(road).getByText('The goal was reached on December 5.')).toBeInTheDocument();
    expect(screen.getByText('Done on December 5')).toBeInTheDocument();
  });

  it('waits on the 1st for a month without its result', async () => {
    seed([{ ...december, result: null }, january]);
    renderSummary();
    expect(
      await screen.findByText(
        "This month's summary isn't ready yet. It's ready once the month has ended and its result is set.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'The whole journey' })).toHaveAttribute(
      'href',
      '/journey',
    );
  });

  it('shows a month not reached on the 2nd', async () => {
    at('2027-01-02T10:00:00Z');
    seed([{ ...december, result: 'not_reached' }, january]);
    renderSummary();
    expect(await screen.findByText('Not this time')).toBeInTheDocument();
    expect(screen.getByText("This time the goal wasn't reached.")).toBeInTheDocument();
  });

  it('has no summary for a month that has not ended', async () => {
    renderSummary(2);
    expect(await screen.findByText(/isn't ready yet/)).toBeInTheDocument();
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    renderSummary();
    expect(await screen.findByRole('heading', { level: 2, name: 'ריצה' })).toBeInTheDocument();
    expect(screen.getByText('הושג!')).toBeInTheDocument();
    expect(screen.getByText('מתוך 22 מתוכננים')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'הדרך אל היעד' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'מזג האוויר של החודש' })).toBeInTheDocument();
  });
});
