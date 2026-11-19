import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from '@/app/paths';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

// What each table returns, and what was written. A small chainable stand-in for the Supabase client.
let rows: Record<string, unknown[]>;
const writes: { table: string; values: unknown }[] = [];
// An error the next insert gets back, such as P0001 (the month is closed).
let insertError: { code: string } | null = null;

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
      builder.insert = (values: unknown) => {
        writes.push({ table, values });
        builder.inserting = true;
        return builder;
      };
      builder.then = (resolve: (value: unknown) => unknown) => {
        if (builder.inserting && insertError) return resolve({ data: null, error: insertError });
        return resolve({ data: rows[table] ?? [], error: null });
      };
      return builder;
    }),
  },
}));

// Running 5 km in under 25 minutes, in one go, 5 sessions of 30 minutes a week, from 1 December.
const running = {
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

const sessionLog = (day: string, value: number | null = null) => ({
  id: `log-${day}-${value}`,
  station_id: 'st-1',
  practiced_on: day,
  minutes: 30,
  value,
  done: false,
  conditions_met: [],
});

function seed(station: object | null = running, logs: object[] = []) {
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
    journeys: station ? [{ id: 'j-1', starts_on: '2026-12-01', stations: [station] }] : [],
    practice_logs: logs,
  };
  writes.length = 0;
  insertError = null;
}

function renderAt(path: string) {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' } } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

// Home renders under the sheet now (19.11), so the first render takes a little longer.
const open = () =>
  screen.findByRole('heading', { level: 2, name: 'Great session!' }, { timeout: 5000 });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const saved = () => writes.filter((write) => write.table === 'practice_logs');
const wheel = (name: string) => screen.getByRole('spinbutton', { name });

beforeEach(() => {
  seed();
  vi.useFakeTimers({ toFake: ['Date'] });
  // Wednesday 9 December 2026, noon in Jerusalem.
  vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
});

afterEach(async () => {
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

describe('logging a session', () => {
  it('logs today with the planned minutes in one tap, and goes home', async () => {
    const router = renderAt(paths.logPractice);
    await open();
    expect(screen.getByText('Run 5 km · within 25 minutes · in one go')).toBeInTheDocument();
    expect(button('Today')).toHaveAttribute('aria-pressed', 'true');
    expect(button(/30\s*plan/)).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(button('Save'));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home));
    expect(saved()[0]!.values).toEqual({
      station_id: 'st-1',
      practiced_on: '2026-12-09',
      minutes: 30,
      value: null,
      done: false,
      conditions_met: [],
      note: null,
    });
  });

  it('can log yesterday, other minutes and a private note', async () => {
    renderAt(paths.logPractice);
    await open();
    fireEvent.click(button('Yesterday'));
    fireEvent.click(button(/45\s*min/));
    fireEvent.click(button('Add a note'));
    fireEvent.change(screen.getByRole('textbox', { name: /Note/ }), {
      target: { value: 'Windy today' },
    });
    fireEvent.click(button('Save'));
    await waitFor(() => expect(saved()).toHaveLength(1));
    expect(saved()[0]!.values).toMatchObject({
      practiced_on: '2026-12-08',
      minutes: 45,
      note: 'Windy today',
    });
  });

  it('offers any day of the month so far', async () => {
    renderAt(paths.logPractice);
    await open();
    fireEvent.click(button('Another day'));
    const days = screen.getByRole('combobox', { name: 'Day of the session' });
    expect(days.querySelectorAll('option')).toHaveLength(9);
    fireEvent.change(days, { target: { value: '2026-12-03' } });
    fireEvent.click(button('Save'));
    await waitFor(() => expect(saved()).toHaveLength(1));
    expect(saved()[0]!.values).toMatchObject({ practiced_on: '2026-12-03' });
  });
});

describe('trying the challenge', () => {
  it('says plainly how far the result is, and when it is the goal', async () => {
    seed(running, [sessionLog('2026-12-02', 26 + 40 / 60)]);
    renderAt(paths.logPractice);
    await open();
    fireEvent.click(screen.getByRole('switch', { name: /Did you try the challenge today/ }));

    // The wheels start at the best time so far.
    expect(wheel('minutes')).toHaveAttribute('aria-valuenow', '26');
    expect(wheel('seconds')).toHaveAttribute('aria-valuenow', '40');
    expect(
      screen.getByText('Just a minute and 40 seconds faster, and you reach the goal.'),
    ).toBeInTheDocument();

    fireEvent.keyDown(wheel('minutes'), { key: 'ArrowUp' });
    fireEvent.keyDown(wheel('minutes'), { key: 'ArrowUp' });
    expect(screen.getByText('This result meets the goal.')).toBeInTheDocument();

    const oneGo = screen.getByRole('group', { name: 'In one go, without stopping?' });
    fireEvent.click(oneGo.querySelectorAll('button')[1]!);
    expect(
      screen.getByText(
        'Your session is saved as usual. The result already meets the goal; what is left: in one go. Next time!',
      ),
    ).toBeInTheDocument();

    fireEvent.click(oneGo.querySelectorAll('button')[0]!);
    expect(screen.getByText("That's the goal!")).toBeInTheDocument();
  });

  it('celebrates the goal reached, and saves the result with its conditions', async () => {
    seed(running, [sessionLog('2026-12-02', 26 + 40 / 60)]);
    const router = renderAt(paths.logPractice);
    await open();
    fireEvent.click(screen.getByRole('switch', { name: /Did you try the challenge today/ }));
    fireEvent.keyDown(wheel('minutes'), { key: 'ArrowUp' });
    fireEvent.keyDown(wheel('minutes'), { key: 'ArrowUp' });
    const oneGo = screen.getByRole('group', { name: 'In one go, without stopping?' });
    fireEvent.click(oneGo.querySelectorAll('button')[0]!);
    fireEvent.click(button('Save'));

    expect(await screen.findByRole('heading', { name: 'You did it!' })).toBeInTheDocument();
    expect(screen.getByText('December · goal reached')).toBeInTheDocument();
    expect(saved()[0]!.values).toMatchObject({ conditions_met: ['one_go'] });
    expect((saved()[0]!.values as { value: number }).value).toBeCloseTo(24 + 40 / 60, 3);

    fireEvent.click(button('So good'));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home));
  });

  it('marks a new best for the month', async () => {
    seed(running, [sessionLog('2026-12-02', 26 + 40 / 60)]);
    renderAt(paths.logPractice);
    await open();
    fireEvent.click(screen.getByRole('switch', { name: /Did you try the challenge today/ }));
    fireEvent.keyDown(wheel('minutes'), { key: 'ArrowUp' });
    expect(
      screen.getByText('A new best this month! Just 40 seconds faster, and you reach the goal.'),
    ).toBeInTheDocument();
    fireEvent.click(button('Save'));
    expect(
      await screen.findByRole('heading', { name: 'Your best this month!' }),
    ).toBeInTheDocument();
  });

  it('asks "Did you do it?" for a done-or-not goal', async () => {
    seed({ ...running, metric_type: 'done', target: null, unit_id: null, conditions: [] });
    renderAt(paths.logPractice);
    await open();
    fireEvent.click(screen.getByRole('switch', { name: /Did you try the challenge today/ }));
    const didIt = screen.getByRole('group', { name: 'Did you do it?' });
    fireEvent.click(didIt.querySelectorAll('button')[1]!);
    expect(screen.getByText('Saved as a practice session. Keep going!')).toBeInTheDocument();
    fireEvent.click(didIt.querySelectorAll('button')[0]!);
    expect(screen.getByText("That's the goal!")).toBeInTheDocument();
  });

  it('asks nothing about a result for a streak, which the database counts', async () => {
    seed({ ...running, metric_type: 'streak', target: 5, unit_id: null, conditions: [] });
    renderAt(paths.logPractice);
    await open();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});

describe('after saving', () => {
  it('celebrates the week completed by plan', async () => {
    seed(running, [
      sessionLog('2026-12-06'),
      sessionLog('2026-12-07'),
      sessionLog('2026-12-08'),
      { ...sessionLog('2026-12-08'), id: 'second' },
    ]);
    renderAt(paths.logPractice);
    await open();
    fireEvent.click(button('Save'));
    expect(await screen.findByRole('heading', { name: 'A full week!' })).toBeInTheDocument();
  });

  it('says when the month is already closed', async () => {
    insertError = { code: 'P0001' };
    renderAt(paths.logPractice);
    await open();
    fireEvent.click(button('Save'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Logging for this month has closed.',
    );
  });
});

describe('nothing to log', () => {
  it('explains an empty month', async () => {
    seed({ ...running, confirmed_at: null });
    renderAt(paths.logPractice);
    expect(
      await screen.findByText('December has no goal, so there is nothing to log this month.'),
    ).toBeInTheDocument();
  });

  it('explains a journey that has not started', async () => {
    vi.setSystemTime(new Date('2026-11-20T10:00:00Z'));
    renderAt(paths.logPractice);
    expect(
      await screen.findByText('Your journey starts on December 1. From then you can log.'),
    ).toBeInTheDocument();
  });

  it('points to the setup without a journey', async () => {
    seed(null);
    renderAt(paths.logPractice);
    expect(
      await screen.findByText("There's no journey yet, so there's nothing to log."),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set up your journey' })).toBeInTheDocument();
  });
});

it('speaks Hebrew', async () => {
  await i18n.changeLanguage('he');
  seed(running, [sessionLog('2026-12-02', 26 + 40 / 60)]);
  renderAt(paths.logPractice);
  expect(
    await screen.findByRole('heading', { level: 2, name: 'כל הכבוד על האימון!' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('switch', { name: /ניסית היום את האתגר/ }));
  expect(screen.getByText('עוד דקה ו-40 שניות מהר יותר, ומגיעים ליעד.')).toBeInTheDocument();
});
