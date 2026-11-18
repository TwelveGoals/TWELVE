import type { Session } from '@supabase/supabase-js';
import { render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from '@/app/paths';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

// What each table returns, and the pace the database computes (#68).
let rows: Record<string, unknown[]>;
let pace: unknown[];

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    // The test clock is off, as everywhere but staging.
    rpc: vi.fn((name: string) =>
      Promise.resolve({
        data: name === 'station_pace' ? pace : { enabled: false, offset_seconds: 0 },
        error: null,
      }),
    ),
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

// Running 5 km in under 25 minutes, in one go, 5 sessions of 30 minutes a week, from 1 December.
const december = {
  id: 'st-1',
  month_index: 1,
  starts_on: '2026-12-01',
  skill_id: 's-running',
  challenge: 'Run 5 km',
  confirmed_at: '2026-11-20T10:00:00Z',
  result: null,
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
  confirmed_at: null,
  skill_id: null,
  metric_type: null,
};

const log = (day: string, value: number | null, conditions: string[] = ['one_go']) => ({
  id: `log-${day}`,
  station_id: 'st-1',
  practiced_on: day,
  minutes: 30,
  value,
  done: false,
  conditions_met: conditions,
});

function seed(stations: object[] = [december, january], logs: object[] = []) {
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
    practice_logs: logs,
    weekly_checkins: [],
  };
  pace = [{ planned: 5, done: 3, gap: 2, tone: 'balanced' }];
}

function renderHome() {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  const router = createMemoryRouter(routes, { initialEntries: [paths.home] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

const at = (iso: string) => vi.setSystemTime(new Date(iso));

// "3/5": the sessions number is its own element (it bumps after a session), so read the whole line.
const sessionsLine = (text: string) =>
  screen.findByText(
    (_, element) => element?.tagName === 'P' && element.textContent === text,
    {},
    {
      timeout: 3000,
    },
  );

// Most checks read the numbers in place: as a user who asked for less motion. One test below
// lets them count up.
const originalMatchMedia = window.matchMedia;
function reducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  reducedMotion(true);
  sessionStorage.clear();
  seed();
  vi.useFakeTimers({ toFake: ['Date'] });
  // Wednesday 9 December 2026, noon in Jerusalem.
  at('2026-12-09T10:00:00Z');
});

afterEach(async () => {
  window.matchMedia = originalMatchMedia;
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

describe('home, during the month', () => {
  it('shows the locked goal, the best so far, days left and sessions', async () => {
    seed(
      [december, january],
      [log('2026-12-02', 31), log('2026-12-05', 28.5), log('2026-12-07', null)],
    );
    renderHome();
    expect(await screen.findByText('Month 1 of 12 · December')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Running' })).toBeInTheDocument();
    expect(screen.getByText('Run 5 km · within 25 minutes · in one go')).toBeInTheDocument();
    expect(screen.getByText('Locked on December 1')).toBeInTheDocument();
    // The best is the lowest time: 28.5 minutes, as on a clock.
    expect(screen.getByText('28:30')).toBeInTheDocument();
    expect(screen.getByText('22')).toBeInTheDocument();
    expect(screen.getByText('days left')).toBeInTheDocument();
    expect(await sessionsLine('3/5')).toBeInTheDocument();
    // 3 sessions of 30 minutes; 5 x 30 minutes a week over 31 days is about 11.1 hours.
    expect(screen.getByText('1.5 / 11.1')).toBeInTheDocument();
  });

  it('counts the numbers up as the cards come in', async () => {
    reducedMotion(false);
    seed(
      [december, january],
      [log('2026-12-02', 31), log('2026-12-05', 28.5), log('2026-12-07', null)],
    );
    renderHome();
    expect(await screen.findByText('22', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await sessionsLine('3/5')).toBeInTheDocument();
    expect(await screen.findByText('1.5 / 11.1', {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('says the pace in the tone of the gap, with a way to log', async () => {
    renderHome();
    expect(
      await screen.findByText(
        "You're 2 sessions behind your plan. 30 minutes today closes the gap. You set this goal, so keep it.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('2 behind')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Log today's practice" })).toHaveAttribute(
      'href',
      paths.logPractice,
    );
  });

  it('is encouraging when there is no gap', async () => {
    pace = [{ planned: 5, done: 6, gap: 0, tone: 'gentle' }];
    renderHome();
    expect(await screen.findByText("You're right on plan. Keep it going.")).toBeInTheDocument();
    expect(screen.queryByText('0 behind')).not.toBeInTheDocument();
  });

  it('has no pace message on the 1st', async () => {
    at('2026-12-01T10:00:00Z');
    pace = [{ planned: 0, done: 0, gap: 0, tone: null }];
    renderHome();
    expect(await screen.findByText('Month 1 of 12 · December')).toBeInTheDocument();
    expect(await sessionsLine('0/0')).toBeInTheDocument();
    expect(screen.queryByText('Your pace')).not.toBeInTheDocument();
  });

  it('celebrates a reached goal', async () => {
    seed([{ ...december, result: 'reached' }, january], [log('2026-12-05', 24)]);
    renderHome();
    expect(await screen.findByText('Goal reached')).toBeInTheDocument();
    expect(
      screen.getByText("This month's goal is reached. Every extra session is a bonus."),
    ).toBeInTheDocument();
    expect(screen.queryByText('Locked on December 1')).not.toBeInTheDocument();
  });

  it('draws a reached goal in the goal gradient', async () => {
    seed([{ ...december, result: 'reached' }, january], [log('2026-12-05', 24)]);
    renderHome();
    await screen.findByText('Goal reached');
    const fill = document.querySelector('circle[style]');
    expect(fill?.getAttribute('style')).toMatch(/stroke: url\("?#goal-ring-/);
  });

  it('after a session, goes on from what home last showed', async () => {
    sessionStorage.setItem('twelve:home:st-1', JSON.stringify({ progress: 0.5, done: 2 }));
    const router = createMemoryRouter(routes, {
      initialEntries: [{ pathname: paths.home, state: { logged: '2026-12-09' } }],
    });
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
      },
      error: null,
    } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
    render(
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>,
    );
    expect(await sessionsLine('3/5')).toBeInTheDocument();
    // What home shows now is kept for the next time.
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('twelve:home:st-1')!)).toEqual({
        progress: 0,
        done: 3,
      }),
    );
    // The state is spent: a reload does not celebrate again.
    expect(router.state.location.state).toBeNull();
  });

  it('shows the 12 stations, this month marked', async () => {
    renderHome();
    const strip = await screen.findByRole('region', { name: 'Your 12 months' });
    expect(within(strip).getByLabelText('December: this month')).toHaveAttribute(
      'aria-current',
      'date',
    );
    expect(within(strip).getByLabelText('January: empty')).toBeInTheDocument();
  });
});

describe('the weekly check-in card', () => {
  it('shows from Friday, until the Tuesday after', async () => {
    at('2026-12-11T10:00:00Z');
    renderHome();
    expect(await screen.findByText('Weekly check-in')).toBeInTheDocument();
    expect(screen.getByText('Open until December 15')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Check in' })).toHaveAttribute('href', paths.checkIn);
  });

  it('is gone once the week is checked in', async () => {
    at('2026-12-11T10:00:00Z');
    rows.weekly_checkins = [{ id: 'c-1' }];
    renderHome();
    expect(await screen.findByText('Month 1 of 12 · December')).toBeInTheDocument();
    expect(screen.queryByText('Weekly check-in')).not.toBeInTheDocument();
  });

  it('is not there on Wednesday', async () => {
    renderHome();
    expect(await screen.findByText('Month 1 of 12 · December')).toBeInTheDocument();
    expect(screen.queryByText('Weekly check-in')).not.toBeInTheDocument();
  });
});

describe('home, other months', () => {
  it('says plainly that a month not confirmed by the 1st is empty', async () => {
    at('2027-01-05T10:00:00Z');
    renderHome();
    expect(
      await screen.findByText(
        'January stays an empty month: the goal was not confirmed by the 1st.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Your pace')).not.toBeInTheDocument();
  });

  it('on the 1st, says last month can still be logged until tonight', async () => {
    at('2027-01-01T10:00:00Z');
    renderHome();
    expect(
      await screen.findByText('You can still log December sessions until tonight.'),
    ).toBeInTheDocument();
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    renderHome();
    expect(await screen.findByText('חודש 1 מתוך 12 · דצמבר')).toBeInTheDocument();
    expect(
      await screen.findByText(
        'יש פער של 2 אימונים מהתוכנית. 30 דקות היום סוגרות אותו. היעד נקבע על ידך, ונעול.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'תיעוד אימון היום' })).toBeInTheDocument();
  });
});
