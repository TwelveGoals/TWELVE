import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

function renderHome(state?: object) {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  const router = createMemoryRouter(routes, {
    initialEntries: [state ? { pathname: paths.home, state } : paths.home],
  });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

const at = (iso: string) => vi.setSystemTime(new Date(iso));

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
  localStorage.clear();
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

// Read a whole line, even when part of it is bold.
const line = (text: string) =>
  screen.findByText(
    (_, element) => element?.tagName === 'P' && element.textContent === text,
    {},
    { timeout: 3000 },
  );

describe("home, during the month (Miri's demo 5)", () => {
  it('shows the challenge, the week on the ring of days, and the road to the goal', async () => {
    seed(
      [december, january],
      [log('2026-12-02', 31), log('2026-12-05', 28.5), log('2026-12-07', null)],
    );
    renderHome();
    expect(await screen.findByRole('heading', { level: 2, name: 'Run 5 km' })).toBeInTheDocument();
    expect(screen.getByText('December · Goal: within 25 minutes, in one go')).toBeInTheDocument();
    // This week runs from Sunday 6 December: one session so far.
    expect(
      screen.getByRole('region', { name: 'December: 1 of 5 sessions this week' }),
    ).toBeInTheDocument();
    expect(
      await line('1 of 5 sessions you planned this week. 4 more to keep to the plan.'),
    ).toBeInTheDocument();
    // The road: from the first result (31:00) to the flag (25:00), the best at 28:30.
    expect(screen.getByText('Your fastest time in December')).toBeInTheDocument();
    expect(screen.getByText('31:00')).toBeInTheDocument();
    expect(screen.getByText('28:30')).toBeInTheDocument();
    expect(screen.getByText('25:00')).toBeInTheDocument();
    expect(
      await line('Only 3 minutes and 30 seconds faster, and you reach the goal.'),
    ).toBeInTheDocument();
    // 3 sessions of 30 minutes; 5 x 30 minutes a week over 31 days is about 11.1 hours.
    expect(screen.getByText('1.5 / 11.1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'I practised today' })).toHaveAttribute(
      'href',
      paths.logPractice,
    );
  });

  it('says when today is logged, and how many are left this week', async () => {
    seed([december, january], [log('2026-12-07', null), log('2026-12-09', null)]);
    renderHome();
    expect(
      await line(
        'Your second session this week is logged. 3 more sessions and the week is on plan.',
      ),
    ).toBeInTheDocument();
  });

  it('counts the hours up as the cards come in', async () => {
    reducedMotion(false);
    seed(
      [december, january],
      [log('2026-12-02', 31), log('2026-12-05', 28.5), log('2026-12-07', null)],
    );
    renderHome();
    expect(await screen.findByText('1.5 / 11.1', {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('has no result yet before the first attempt', async () => {
    renderHome();
    expect(
      await screen.findByText('No result yet. When you try the challenge, it shows here.'),
    ).toBeInTheDocument();
  });

  it('says the pace in the tone of the gap', async () => {
    renderHome();
    expect(
      await screen.findByText(
        "You're 2 sessions behind your plan. 30 minutes today makes it smaller. You set this goal, so keep it.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('2 behind')).toBeInTheDocument();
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
    expect(
      await screen.findByRole('region', { name: 'December: 0 of 5 sessions this week' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Your pace')).not.toBeInTheDocument();
  });

  it('marks a reached goal, and the sessions after it as a bonus', async () => {
    seed(
      [{ ...december, result: 'reached' }, january],
      [log('2026-12-05', 24), log('2026-12-08', null)],
    );
    renderHome();
    expect(
      await line("December's goal is reached. Every session from now on is a bonus."),
    ).toBeInTheDocument();
    expect(await line('You reached the goal!')).toBeInTheDocument();
    expect(screen.getByText('Bonus')).toBeInTheDocument();
    expect(
      screen.getByText('Every session from now on is a bonus. Enjoy the ride!'),
    ).toBeInTheDocument();
  });

  it('runs a practice timer, and its minutes go into the log', async () => {
    const router = renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.getByText('The timer is running')).toBeInTheDocument();
    // The start stays on the device, so the timer survives closing the app.
    expect(Number(localStorage.getItem('twelve:timer'))).toBeGreaterThan(0);

    // Its own window opens with the big clock (Miri, 19.11); Hide keeps it running in the card.
    const window = screen.getByRole('dialog', { name: 'The timer is running' });
    fireEvent.click(within(window).getByRole('button', { name: 'Hide' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    at('2026-12-09T10:20:00Z');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: "I'm done" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.logPractice));
    expect(localStorage.getItem('twelve:timer')).toBeNull();
    expect(
      await screen.findByText('The timer counted the time. You can change it:'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /20\s*timer/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('after a session, celebrates once', async () => {
    seed([december, january], [log('2026-12-09', null)]);
    const router = renderHome({ logged: '2026-12-09' });
    expect(
      await line(
        'Your first session this week is logged. 4 more sessions and the week is on plan.',
      ),
    ).toBeInTheDocument();
    // The state is spent: a reload does not celebrate again.
    await waitFor(() => expect(router.state.location.state).toBeNull());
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
  it('shows from Thursday, until Saturday', async () => {
    at('2026-12-11T10:00:00Z');
    renderHome();
    expect(await screen.findByText('Weekly check-in')).toBeInTheDocument();
    expect(screen.getByText('Open until December 12')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Check in' })).toHaveAttribute('href', paths.checkIn);
  });

  it('is gone once the week is checked in', async () => {
    at('2026-12-11T10:00:00Z');
    rows.weekly_checkins = [{ id: 'c-1' }];
    renderHome();
    expect(await screen.findByRole('heading', { level: 2, name: 'Run 5 km' })).toBeInTheDocument();
    expect(screen.queryByText('Weekly check-in')).not.toBeInTheDocument();
  });

  it('is not there on Wednesday', async () => {
    renderHome();
    expect(await screen.findByRole('heading', { level: 2, name: 'Run 5 km' })).toBeInTheDocument();
    expect(screen.queryByText('Weekly check-in')).not.toBeInTheDocument();
  });
});

// The next month's challenge (#94): from 7 days before this month ends, in the top line.
describe('home, the next month', () => {
  it('asks to choose the next challenge in the last 7 days', async () => {
    at('2026-12-27T10:00:00Z');
    renderHome();
    expect(
      await screen.findByText('January starts in 5 days and has no goal yet.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose the challenge' })).toHaveAttribute(
      'href',
      paths.journeySetup,
    );
  });

  it('says nothing about it earlier in the month', async () => {
    at('2026-12-20T10:00:00Z');
    renderHome();
    await screen.findByText('Your pace');
    expect(screen.queryByText(/January starts in/)).not.toBeInTheDocument();
  });

  it('says when the next goal is ready, and offers to change it', async () => {
    at('2026-12-30T10:00:00Z');
    seed([december, { ...january, confirmed_at: '2026-12-28T10:00:00Z', skill_id: 's-running' }]);
    renderHome();
    expect(await screen.findByText("January's goal is ready.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change the goal' })).toBeInTheDocument();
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

  it('in an empty month on the 1st, shows last month and a way to log it', async () => {
    at('2027-01-01T10:00:00Z');
    seed([december, january], [log('2026-12-02', 31), log('2026-12-05', 28.5)]);
    renderHome();
    const card = await screen.findByRole('region', { name: 'Running' });
    expect(within(card).getByText('Last month · December')).toBeInTheDocument();
    expect(within(card).getByText('Waiting for its result')).toBeInTheDocument();
    expect(within(card).getByText('2')).toBeInTheDocument();
    expect(within(card).getByText('28:30')).toBeInTheDocument();
    expect(
      within(card).getByText(
        'You can still log December sessions until tonight. Then its result is decided.',
      ),
    ).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Log a December session' })).toHaveAttribute(
      'href',
      paths.logPractice,
    );
    // On the strip, December waits for its result.
    expect(screen.getByLabelText('December: waiting for its result')).toBeInTheDocument();
  });

  it("later in an empty month, shows last month's result", async () => {
    at('2027-01-05T10:00:00Z');
    seed([{ ...december, result: 'not_reached' }, january], [log('2026-12-02', 31)]);
    renderHome();
    const card = await screen.findByRole('region', { name: 'Running' });
    expect(within(card).getByText('Not reached')).toBeInTheDocument();
    expect(
      within(card).getByText(
        "December's goal was not reached this time. Next time is a fresh start.",
      ),
    ).toBeInTheDocument();
    // Its summary is ready (#120): from the card, and in the top line for the month's first week.
    expect(within(card).getByRole('link', { name: 'See the summary' })).toHaveAttribute(
      'href',
      '/journey/month/1',
    );
    expect(screen.getByText("December's summary is ready.")).toBeInTheDocument();
  });

  it("offers last month's summary only in the first week", async () => {
    at('2027-01-08T10:00:00Z');
    seed([{ ...december, result: 'reached' }, january], [log('2026-12-02', 24)]);
    renderHome();
    await screen.findByRole('region', { name: 'Running' });
    expect(screen.queryByText("December's summary is ready.")).not.toBeInTheDocument();
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    renderHome();
    // Her words are in English: the title comes from the library, her words kept beside it (19.11).
    expect(
      await screen.findByRole('heading', { level: 2, name: 'ריצת 5 ק״מ' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Run 5 km', { selector: 'bdi' })).toBeInTheDocument();
    expect(screen.getByText('דצמבר · היעד: תוך 25 דקות, ברצף אחד')).toBeInTheDocument();
    expect(
      await screen.findByText(
        'יש פער של 2 אימונים מהתוכנית. 30 דקות היום מקטינות אותו. היעד נקבע על ידך, ונעול.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'התאמנתי היום' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'הפעלה' })).toBeInTheDocument();
  });
});
