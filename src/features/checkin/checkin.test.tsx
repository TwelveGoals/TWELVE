import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from '@/app/paths';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

let rows: Record<string, unknown[]>;
const writes: { table: string; values: unknown }[] = [];

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn((name: string) =>
      Promise.resolve({
        data: name === 'station_pace' ? [] : { enabled: false, offset_seconds: 0 },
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
      builder.update = (values: unknown) => {
        writes.push({ table: table + ':update', values });
        return builder;
      };
      builder.insert = (values: unknown) => {
        writes.push({ table, values });
        return builder;
      };
      builder.then = (resolve: (value: unknown) => unknown) =>
        resolve({ data: rows[table] ?? [], error: null });
      return builder;
    }),
  },
}));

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
  conditions: [],
  audience_size: null,
  sessions_per_week: 5,
  minutes_per_session: 30,
};

const log = (day: string) => ({
  id: `log-${day}`,
  station_id: 'st-1',
  practiced_on: day,
  minutes: 45,
  value: null,
  done: false,
  conditions_met: [],
});

function seed(checkins: object[] = []) {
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
    units: [],
    journeys: [{ id: 'j-1', starts_on: '2026-12-01', stations: [december] }],
    // The week of Sunday 6 December: three sessions; one the week before.
    practice_logs: [log('2026-12-02'), log('2026-12-06'), log('2026-12-08'), log('2026-12-10')],
    weekly_checkins: checkins,
  };
  writes.length = 0;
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

const originalMatchMedia = window.matchMedia;

beforeEach(() => {
  // Numbers in place at once, as for a user who asked for less motion.
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  seed();
  vi.useFakeTimers({ toFake: ['Date'] });
  // Friday 11 December 2026, noon in Jerusalem: the week's check-in is open.
  vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
});

afterEach(async () => {
  window.matchMedia = originalMatchMedia;
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

const title = () => screen.findByRole('heading', { level: 2, name: 'How was your week?' });

describe('the weekly check-in', () => {
  it('shows the week from the logs: three sessions of five, 2.3 hours', async () => {
    renderAt(paths.checkIn);
    await title();
    expect(screen.getByText('6 to December 12')).toBeInTheDocument();
    expect(screen.getByText('sessions of 5').previousSibling).toHaveTextContent('3');
    expect(screen.getByText('practice hours').previousSibling).toHaveTextContent('2.3');
    expect(screen.getByText("Pick one. There's no wrong answer.")).toBeInTheDocument();
  });

  it('asks for the feeling before saving, then saves shortcuts and own words', async () => {
    renderAt(paths.checkIn);
    await title();
    fireEvent.click(screen.getByRole('button', { name: "I'm done with the week" }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pick how the week felt first.');

    fireEvent.click(screen.getByRole('radio', { name: 'Good' }));
    expect(screen.getByText('So good to hear! Keep it up.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Started small' }));
    const own = screen.getByRole('textbox', { name: /What helped\?/ });
    fireEvent.change(own, { target: { value: 'Ran with a friend' } });
    fireEvent.submit(own.closest('form')!);
    expect(screen.getByRole('button', { name: 'Remove: Ran with a friend' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tired' }));

    fireEvent.click(screen.getByRole('button', { name: "I'm done with the week" }));
    expect(await screen.findByRole('heading', { name: 'The week is closed!' })).toBeInTheDocument();
    expect(writes.find((w) => w.table === 'weekly_checkins')!.values).toEqual({
      week_starts_on: '2026-12-06',
      feeling: 4,
      helped: 'Started small · Ran with a friend',
      hindered: 'Tired',
    });
  });

  it('removes own words with the bin', async () => {
    renderAt(paths.checkIn);
    await title();
    const own = screen.getByRole('textbox', { name: /What got in the way\?/ });
    fireEvent.change(own, { target: { value: 'Exams' } });
    fireEvent.submit(own.closest('form')!);
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Exams' }));
    await waitFor(() => expect(screen.queryByText('Exams')).not.toBeInTheDocument());
  });

  it('a hard week closes kindly', async () => {
    renderAt(paths.checkIn);
    await title();
    fireEvent.click(screen.getByRole('radio', { name: 'Hard' }));
    fireEvent.click(screen.getByRole('button', { name: "I'm done with the week" }));
    const moment = await screen.findByRole('status');
    expect(
      within(moment).getByRole('heading', {
        name: 'The week is closed, and the next one starts fresh',
      }),
    ).toBeInTheDocument();
  });

  it('says when it opens, midweek', async () => {
    vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
    renderAt(paths.checkIn);
    expect(
      await screen.findByText('The weekly check-in opens on Thursday, December 10.'),
    ).toBeInTheDocument();
  });

  it('has no check-in in a first week that starts on Thursday or later', async () => {
    // As on 1 January 2027, a Friday: the journey starts on Thursday 10 December.
    rows.journeys = [{ id: 'j-1', starts_on: '2026-12-10', stations: [december] }];
    renderAt(paths.checkIn);
    expect(
      await screen.findByText('The weekly check-in opens on Thursday, December 17.'),
    ).toBeInTheDocument();
  });

  it('opens a week already sent with its answers, to change until Saturday night', async () => {
    seed([{ id: 'c-1', feeling: 2, helped: 'Started small · Ran with a friend', hindered: null }]);
    renderAt(paths.checkIn);
    expect(
      await screen.findByText('Already sent this week. You can change it until Saturday night.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Challenging' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Started small' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Remove: Ran with a friend' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update the week' })).toBeInTheDocument();
  });

  it('speaks Hebrew', async () => {
    await i18n.changeLanguage('he');
    renderAt(paths.checkIn);
    expect(
      await screen.findByRole('heading', { level: 2, name: 'איך היה השבוע?' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'מצוין' }));
    expect(screen.getByText('איזה כיף! כל הכבוד על השבוע הזה.')).toBeInTheDocument();
  });
});
