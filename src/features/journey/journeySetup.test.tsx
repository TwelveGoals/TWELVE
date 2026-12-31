import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from '@/app/paths';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

// What each table returns, and what was written. A small chainable stand-in for the Supabase client.
let rows: Record<string, unknown[]>;
let singles: Record<string, unknown>;
// What goal_availability answers (repeat and block rules, #50).
let availability: unknown = { allowed: true };
const writes: { table: string; kind: 'insert' | 'update'; values: unknown }[] = [];
// An error the next update gets back, such as 23514 (blocked) or P0001 (the month is locked).
let updateError: { code: string } | null = null;

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    // The test clock is off, as everywhere but staging.
    rpc: vi.fn((name: string) =>
      Promise.resolve({
        data: name === 'goal_availability' ? availability : { enabled: false, offset_seconds: 0 },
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
      builder.insert = (values: unknown) => {
        writes.push({ table, kind: 'insert', values });
        return builder;
      };
      builder.update = (values: unknown) => {
        writes.push({ table, kind: 'update', values });
        builder.updating = values;
        return builder;
      };
      builder.single = () => Promise.resolve({ data: singles[table], error: null });
      builder.then = (resolve: (value: unknown) => unknown) => {
        if (builder.updating && updateError) return resolve({ data: null, error: updateError });
        // Like the database: a confirmation is stamped on the first station.
        const values = builder.updating as Record<string, unknown> | undefined;
        if (table === 'stations' && values && 'confirmed_at' in values) {
          const journey = rows.journeys?.[0] as { stations: Record<string, unknown>[] } | undefined;
          if (journey) journey.stations[0]!.confirmed_at = '2026-11-15T12:00:00Z';
        }
        return resolve({ data: rows[table] ?? [], error: null });
      };
      return builder;
    }),
  },
}));

const categories = [
  {
    id: 'c-strength',
    code: 'strength',
    name_he: 'כוח וגמישות',
    name_en: 'Strength and flexibility',
  },
  { id: 'c-outdoor', code: 'outdoor_sports', name_he: 'ספורט בחוץ', name_en: 'Outdoor sports' },
  { id: 'c-music', code: 'music', name_he: 'מוזיקה', name_en: 'Music' },
];

const skill = (id: string, category: string, en: string, he: string, extra: object = {}) => ({
  id,
  category_id: category,
  name_en: en,
  name_he: he,
  description_en: `About ${en}`,
  description_he: `על ${he}`,
  default_metric_type: 'done',
  default_target: null,
  default_unit_id: null,
  status: 'published',
  suggested_by: null,
  ...extra,
});

function seed() {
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
    skill_categories: categories,
    skills: [
      skill('s-handstand', 'c-strength', 'Handstand', 'עמידת ידיים', {
        default_metric_type: 'duration',
        default_target: 30,
        default_unit_id: 'u-seconds',
      }),
      skill('s-running', 'c-outdoor', 'Running', 'ריצה', {
        default_metric_type: 'time',
        default_target: 25,
        default_unit_id: 'u-minutes',
        is_light: false,
      }),
      skill('s-walking', 'c-outdoor', 'Walking', 'הליכה'),
      // Someone else's suggestion, which only an admin would get from the database.
      skill('s-other', 'c-music', 'Kazoo', 'קאזו', {
        status: 'pending',
        suggested_by: 'user-2',
        default_metric_type: null,
      }),
    ],
    units: [
      {
        id: 'u-seconds',
        metric_type: 'duration',
        name_en: 'seconds',
        name_he: 'שניות',
        lower_is_harder: false,
      },
      {
        id: 'u-minutes',
        metric_type: 'time',
        name_en: 'minutes',
        name_he: 'דקות',
        lower_is_harder: true,
      },
    ],
    journeys: [],
  };
  singles = { journeys: { id: 'j-1' }, stations: { id: 'st-1' }, skills: { id: 's-new' } };
  writes.length = 0;
  availability = { allowed: true };
  updateError = null;
}

// A journey whose first month already has a skill (step 1 done), and maybe more of the goal.
function withStation(station: object = {}) {
  rows.journeys = [
    {
      id: 'j-1',
      starts_on: '2026-12-01',
      stations: [
        {
          id: 'st-1',
          month_index: 1,
          starts_on: '2026-12-01',
          result: null,
          skill_id: 's-handstand',
          challenge: null,
          confirmed_at: null,
          metric_type: null,
          target: null,
          unit_id: null,
          conditions: [],
          audience_size: null,
          sessions_per_week: null,
          minutes_per_session: null,
          ...station,
        },
      ],
    },
  ];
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

const tile = (name: RegExp) => screen.getByRole('button', { name });
const title = () => screen.findByRole('heading', { level: 1, name: 'Choose a skill' });
const stationUpdate = (values: object) => ({
  table: 'stations',
  kind: 'update',
  values: {
    challenge: null,
    metric_type: null,
    target: null,
    unit_id: null,
    conditions: [],
    audience_size: null,
    ...values,
  },
});

beforeEach(() => {
  seed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
});

afterEach(async () => {
  vi.useRealTimers();
  await i18n.changeLanguage('en');
});

describe('journey setup, step 1', () => {
  it('shows the categories as tiles, and the start of the journey', async () => {
    renderAt(paths.journeySetup);
    await title();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.getByText('Your journey starts on December 1, 2026')).toBeInTheDocument();
    const tiles = within(screen.getByRole('group', { name: 'Categories' })).getAllByRole('button');
    expect(tiles.map((button) => button.textContent)).toEqual([
      'Strength and flexibility1 skills',
      'Outdoor sports2 skills',
      'Music0 skills',
    ]);
    expect(screen.queryByRole('radio', { name: 'Running' })).not.toBeInTheDocument();
  });

  it('a tile shows its skills, and a skill shows its suggested goal', async () => {
    renderAt(paths.journeySetup);
    await title();
    fireEvent.click(tile(/Outdoor sports/));
    expect(tile(/Outdoor sports/)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('radio', { name: 'Running' }));
    expect(screen.getByText('About Running')).toBeInTheDocument();
    expect(screen.getByText('Time to finish · within 25 minutes')).toBeInTheDocument();
    expect(screen.getByText('Suggestion')).toBeInTheDocument();

    fireEvent.click(tile(/Strength and flexibility/));
    expect(tile(/Outdoor sports/)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('radio', { name: 'Handstand' })).toBeInTheDocument();
  });

  it('labels no skill as light, and hides suggestions of other people', async () => {
    renderAt(paths.journeySetup);
    await title();
    fireEvent.click(tile(/Music/));
    expect(screen.queryByText(/light/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Kazoo' })).not.toBeInTheDocument();
  });

  it('asks for a skill before continuing', async () => {
    renderAt(paths.journeySetup);
    await title();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a skill to continue');
    expect(writes).toHaveLength(0);
  });

  it('starts the journey with the chosen skill and moves to step 2', async () => {
    const router = renderAt(paths.journeySetup);
    await title();
    fireEvent.click(tile(/Outdoor sports/));
    fireEvent.click(screen.getByRole('radio', { name: 'Running' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journeySetupGoal));
    expect(writes).toEqual([
      { table: 'journeys', kind: 'insert', values: { user_id: 'user-1' } },
      stationUpdate({ skill_id: 's-running' }),
    ]);
  });

  it('lets the user word the goal her own way with the pencil', async () => {
    const router = renderAt(paths.journeySetup);
    await title();
    fireEvent.click(tile(/Outdoor sports/));
    fireEvent.click(screen.getByRole('radio', { name: 'Running' }));
    fireEvent.click(screen.getByRole('button', { name: 'Word the goal your way' }));
    const field = screen.getByLabelText('The goal in your words');
    expect(field).toHaveValue('About Running');
    fireEvent.change(field, { target: { value: 'Run 10 km on the beach' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save the wording' }));
    expect(screen.getByText('Run 10 km on the beach')).toBeInTheDocument();
    expect(screen.getByText('Your wording')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journeySetupGoal));
    expect(writes[1]).toEqual(
      stationUpdate({ skill_id: 's-running', challenge: 'Run 10 km on the beach' }),
    );
  });

  it('saves "your own challenge" as a suggestion and continues at once', async () => {
    const router = renderAt(paths.journeySetup);
    await title();
    fireEvent.click(tile(/Music/));
    fireEvent.click(screen.getByRole('radio', { name: 'Your own challenge' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Give the challenge a name')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Name of the challenge'), {
      target: { value: ' Ukulele ' },
    });
    // The open category is preselected for the suggestion.
    expect(
      within(screen.getByRole('radiogroup', { name: 'Category' })).getByRole('radio', {
        name: 'Music',
      }),
    ).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journeySetupGoal));
    expect(writes[0]).toEqual({
      table: 'skills',
      kind: 'insert',
      values: {
        category_id: 'c-music',
        name_en: 'Ukulele',
        status: 'pending',
        suggested_by: 'user-1',
      },
    });
    expect(writes[2]).toEqual(stationUpdate({ skill_id: 's-new' }));
  });

  it('keeps the skill and wording of the first month when coming back', async () => {
    rows.journeys = [
      {
        id: 'j-1',
        starts_on: '2026-12-01',
        stations: [
          {
            id: 'st-1',
            month_index: 1,
            starts_on: '2026-12-01',
            skill_id: 's-handstand',
            challenge: 'Hold it for a whole song',
            confirmed_at: null,
          },
        ],
      },
    ];
    renderAt(paths.journeySetup);
    await title();
    expect(tile(/Strength and flexibility/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('radio', { name: 'Handstand' })).toBeChecked();
    expect(screen.getByText('Hold it for a whole song')).toBeInTheDocument();
  });

  it('is not offered once the journey has begun', async () => {
    rows.journeys = [
      {
        id: 'j-1',
        starts_on: '2026-11-01',
        stations: [{ id: 'st-1', month_index: 1, skill_id: 's-handstand', confirmed_at: null }],
      },
    ];
    const router = renderAt(paths.journeySetup);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journey));
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    renderAt(paths.journeySetup);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'בחירת מיומנות' }),
    ).toBeInTheDocument();
    expect(screen.getByText('שלב 1 מתוך 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /ספורט בחוץ/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'ריצה' }));
    expect(screen.getByText('זמן לסיום · תוך 25 דקות')).toBeInTheDocument();
  });
});

describe('home before journey setup', () => {
  it("invites the user to choose the first month's challenge", async () => {
    renderAt(paths.home);
    expect(
      await screen.findByRole('heading', { name: 'Your journey starts on December 1' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose a challenge' })).toHaveAttribute(
      'href',
      paths.journeySetup,
    );
  });
});

describe('journey setup, step 2', () => {
  const goalTitle = () => screen.findByRole('heading', { level: 1, name: 'Make it measurable' });
  const preview = () => screen.getByText('Your goal').nextElementSibling;

  beforeEach(() => {
    rows.units = [
      ...(rows.units ?? []),
      {
        id: 'u-minutes-duration',
        metric_type: 'duration',
        name_en: 'minutes',
        name_he: 'דקות',
        lower_is_harder: false,
      },
    ];
    withStation();
  });

  it('starts from the skill in the library', async () => {
    renderAt(paths.journeySetupGoal);
    await goalTitle();
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('The challenge')).toHaveValue('About Handstand');
    expect(screen.getByRole('radio', { name: 'Duration' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('At least')).toHaveValue(30);
    expect(screen.getByRole('radio', { name: 'seconds' })).toHaveAttribute('aria-checked', 'true');
    expect(preview()).toHaveTextContent('About Handstand · at least 30 seconds');
    expect(screen.getByText('About 11 hours in December 2026')).toBeInTheDocument();
  });

  it('changes the measure, the number and the conditions', async () => {
    renderAt(paths.journeySetupGoal);
    await goalTitle();
    fireEvent.click(screen.getByRole('radio', { name: 'Time to finish' }));
    expect(screen.getByLabelText('Within')).toHaveValue(null);
    expect(screen.getByRole('radio', { name: 'minutes' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.change(screen.getByLabelText('Within'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'In one go' }));
    fireEvent.click(screen.getByRole('button', { name: 'In front of an audience' }));
    expect(screen.getByLabelText('Audience size, at least')).toHaveValue(20);
    expect(preview()).toHaveTextContent(
      'About Handstand · within 20 minutes · in one go · in front of at least 20 people',
    );
  });

  it('asks for a number above 0 before continuing', async () => {
    renderAt(paths.journeySetupGoal);
    await goalTitle();
    fireEvent.change(screen.getByLabelText('At least'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Enter a number above 0')).toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it('saves the goal and the plan, then moves to step 3', async () => {
    const router = renderAt(paths.journeySetupGoal);
    await goalTitle();
    fireEvent.click(screen.getByRole('button', { name: 'No mistakes' }));
    fireEvent.change(screen.getByLabelText('Sessions per week'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journeySetupConfirm));
    expect(writes).toEqual([
      {
        table: 'stations',
        kind: 'update',
        values: {
          challenge: null,
          metric_type: 'duration',
          target: 30,
          unit_id: 'u-seconds',
          conditions: ['no_mistakes'],
          audience_size: null,
          sessions_per_week: 3,
          minutes_per_session: 30,
        },
      },
    ]);
  });

  it('keeps what was saved when coming back', async () => {
    withStation({
      challenge: 'Handstand against the wall',
      metric_type: 'duration',
      target: 45,
      unit_id: 'u-seconds',
      conditions: ['witness'],
      sessions_per_week: 4,
      minutes_per_session: 20,
    });
    renderAt(paths.journeySetupGoal);
    await goalTitle();
    expect(screen.getByLabelText('The challenge')).toHaveValue('Handstand against the wall');
    expect(screen.getByLabelText('At least')).toHaveValue(45);
    expect(screen.getByRole('button', { name: 'In front of a witness' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByLabelText('Sessions per week')).toHaveValue('4');
  });

  it('explains a blocked goal and does not save it', async () => {
    availability = { allowed: false, reason: 'reached', opens_on: '2027-03-01' };
    renderAt(paths.journeySetupGoal);
    await goalTitle();
    expect(
      await screen.findByText(
        'You reached it, so it is closed for 12 months. It opens again in March 2027.',
        {},
        { timeout: 2000 },
      ),
    ).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('This goal is not available yet');
    expect(writes).toEqual([]);
  });

  it('sends back to step 1 when there is no skill yet', async () => {
    withStation({ skill_id: null });
    const router = renderAt(paths.journeySetupGoal);
    await title();
    expect(router.state.location.pathname).toBe(paths.journeySetup);
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    renderAt(paths.journeySetupGoal);
    expect(await screen.findByRole('heading', { level: 1, name: 'יעד מדיד' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'משך' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('journey setup, step 3', () => {
  const confirmTitle = () =>
    screen.findByRole('heading', { level: 1, name: 'Ready for December?' });
  const understood = () =>
    screen.getByRole('switch', { name: /I'm in.*From December 1 the goal is locked/ });

  beforeEach(() => {
    rows.units = [
      ...(rows.units ?? []),
      {
        id: 'u-seconds',
        metric_type: 'duration',
        name_en: 'seconds',
        name_he: 'שניות',
        lower_is_harder: false,
      },
    ];
    withStation({
      metric_type: 'duration',
      target: 30,
      unit_id: 'u-seconds',
      conditions: ['one_go'],
      sessions_per_week: 5,
      minutes_per_session: 30,
    });
  });

  it('sums up the goal and the plan, and says what happens next', async () => {
    renderAt(paths.journeySetupConfirm);
    await confirmTitle();
    expect(screen.getByText('Step 3 of 3')).toBeInTheDocument();
    // The challenge in the middle of the ring; the number, conditions and plan as chips.
    expect(screen.getByText('Handstand')).toBeInTheDocument();
    expect(screen.getByText('About Handstand')).toBeInTheDocument();
    for (const chip of [
      'at least 30 seconds',
      'in one go',
      '5 sessions a week',
      '30 minutes a session',
    ])
      expect(screen.getByText(chip)).toBeInTheDocument();
    // 15 November, 14:00 in Jerusalem: 15 days and 10 hours to midnight on 1 December there.
    expect(screen.getByText('Starts in 15 days ·')).toBeInTheDocument();
    // 5 sessions of 30 minutes a week, over December's 31 days.
    expect(
      screen.getByText(
        'In December that is about 11 hours of practice. Enough to see real change.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('10:00:00')).toBeInTheDocument();
    expect(
      screen.getByText(/From then on nobody can change it, not even the app's admins/),
    ).toBeInTheDocument();
  });

  it('asks the user to say she understands before locking', async () => {
    renderAt(paths.journeySetupConfirm);
    await confirmTitle();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm. It locks on December 1' }));
    expect(await screen.findByText('Confirm "I\'m in" first.')).toBeInTheDocument();
    expect(writes).toHaveLength(0);
  });

  it('locks the goal and celebrates', async () => {
    renderAt(paths.journeySetupConfirm);
    await confirmTitle();
    fireEvent.click(understood());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm. It locks on December 1' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: "You're on your way!" }),
    ).toBeInTheDocument();
    expect(writes).toEqual([
      { table: 'stations', kind: 'update', values: { confirmed_at: expect.any(String) } },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Goal confirmed');
    expect(
      screen.getByText(/Your goal is set\. On December 1 it locks and the month begins/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'To the home screen' })).toHaveAttribute(
      'href',
      paths.home,
    );
  });

  it('explains a goal that became blocked since step 2', async () => {
    updateError = { code: '23514' };
    renderAt(paths.journeySetupConfirm);
    await confirmTitle();
    fireEvent.click(understood());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm. It locks on December 1' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This goal is not available any more.',
    );
    expect(screen.getByRole('link', { name: 'Back to the goal' })).toHaveAttribute(
      'href',
      paths.journeySetupGoal,
    );
  });

  it('moves to the journey page if the month began while the screen was open', async () => {
    updateError = { code: 'P0001' };
    const router = renderAt(paths.journeySetupConfirm);
    await confirmTitle();
    fireEvent.click(understood());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm. It locks on December 1' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journey));
  });

  it('sends back to step 2 while the goal is not complete', async () => {
    withStation({ metric_type: null });
    const router = renderAt(paths.journeySetupConfirm);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journeySetupGoal));
  });

  it('shows a confirmed goal as ready, and it can still change before the 1st', async () => {
    withStation({
      metric_type: 'done',
      sessions_per_week: 3,
      minutes_per_session: 20,
      confirmed_at: '2026-11-14T10:00:00Z',
    });
    renderAt(paths.journeySetupConfirm);
    expect(
      await screen.findByRole('heading', { level: 1, name: "You're on your way!" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Confirm. It locks on December 1' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change the goal' })).toHaveAttribute(
      'href',
      paths.journeySetupGoal,
    );
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    renderAt(paths.journeySetupConfirm);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'מוכנים לדצמבר?' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('switch', { name: /אני בפנים.*מ-1 בדצמבר היעד נעול/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'אישור. ננעל ב-1 בדצמבר' })).toBeInTheDocument();
  });
});

// Choosing the next challenge (#94, decisions of 6.12): once the journey has begun, the setup
// screens work on the next month only.
describe('choosing the next challenge', () => {
  function journeyUnderway(next: object = {}, current: object = {}) {
    const station = {
      challenge: null,
      metric_type: null,
      target: null,
      unit_id: null,
      conditions: [],
      audience_size: null,
      sessions_per_week: null,
      minutes_per_session: null,
    };
    rows.journeys = [
      {
        id: 'j-1',
        starts_on: '2026-11-01',
        stations: [
          {
            ...station,
            id: 'st-1',
            month_index: 1,
            starts_on: '2026-11-01',
            skill_id: 's-handstand',
            confirmed_at: '2026-10-20T10:00:00Z',
            result: null,
            ...current,
          },
          {
            ...station,
            id: 'st-2',
            month_index: 2,
            starts_on: '2026-12-01',
            skill_id: null,
            confirmed_at: null,
            result: null,
            ...next,
          },
        ],
      },
    ];
  }

  beforeEach(() => {
    rows.units = [
      ...(rows.units ?? []),
      {
        id: 'u-seconds',
        metric_type: 'duration',
        name_en: 'seconds',
        name_he: 'שניות',
        lower_is_harder: false,
      },
    ];
  });

  it('names the next month on step 1', async () => {
    journeyUnderway();
    renderAt(paths.journeySetup);
    await title();
    expect(
      screen.getByText('One skill for December. Pick a category to see its skills.'),
    ).toBeInTheDocument();
    expect(screen.getByText('December starts on December 1, 2026')).toBeInTheDocument();
  });

  it('suggests raising the bar on step 2 once this month is reached', async () => {
    journeyUnderway({ skill_id: 's-handstand' }, { result: 'reached' });
    renderAt(paths.journeySetupGoal);
    await screen.findByRole('heading', { level: 1, name: 'Make it measurable' });
    expect(
      screen.getByText(
        'Turn your challenge for December into a goal you can check at the end of the month.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("You reached this month's goal. Want to raise the bar?"),
    ).toBeInTheDocument();
  });

  it('does not suggest it while this month has no result', async () => {
    journeyUnderway({ skill_id: 's-handstand' });
    renderAt(paths.journeySetupGoal);
    await screen.findByRole('heading', { level: 1, name: 'Make it measurable' });
    expect(screen.queryByText(/raise the bar/)).not.toBeInTheDocument();
  });

  it('calls it the next station on step 3', async () => {
    journeyUnderway({
      skill_id: 's-handstand',
      metric_type: 'duration',
      target: 30,
      unit_id: 'u-seconds',
      sessions_per_week: 4,
      minutes_per_session: 20,
    });
    renderAt(paths.journeySetupConfirm);
    await screen.findByRole('heading', { level: 1, name: 'Ready for December?' });
    expect(screen.getByText('Station 2 of your journey')).toBeInTheDocument();
  });

  it('goes to the journey page when there is no next month', async () => {
    journeyUnderway();
    rows.journeys = [{ ...(rows.journeys as object[])[0], stations: [] }];
    const router = renderAt(paths.journeySetup);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.journey));
  });
});

describe('home, before the 1st', () => {
  const confirmedGoal = {
    metric_type: 'done',
    sessions_per_week: 3,
    minutes_per_session: 20,
    confirmed_at: '2026-11-14T10:00:00Z',
  };

  it('counts the days left to confirm the goal', async () => {
    renderAt(paths.home);
    // 15 November in Jerusalem: 16 days until 1 December.
    expect(
      await screen.findByText('Days left to confirm your goal for December: 16'),
    ).toBeInTheDocument();
  });

  it('shows a confirmed goal, which can still change', async () => {
    withStation(confirmedGoal);
    renderAt(paths.home);
    expect(
      await screen.findByRole('heading', { name: 'Your goal is ready. We start on December 1' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change the goal' })).toBeInTheDocument();
  });

  // The new home before the start (31.12, option A of the demo).
  it('counts down to the 1st in a ring, with what to get ready and what comes next', async () => {
    withStation(confirmedGoal);
    renderAt(paths.home);
    expect(await screen.findByText('16')).toBeInTheDocument();
    expect(screen.getByText('until December 1')).toBeInTheDocument();
    expect(screen.getByText('3 sessions a week · 20 minutes each')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Get ready for December 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send an invite' })).toBeInTheDocument();
    expect(screen.getByText('On December 1 the goal locks')).toBeInTheDocument();
  });

  it('says that without a confirmed goal the month stays empty', async () => {
    renderAt(paths.home);
    expect(
      await screen.findByText(
        'Without a confirmed goal by the 1st, December stays an empty month.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/sessions a week/)).not.toBeInTheDocument();
  });
  // After the 1st, home shows the month itself: src/features/home/home.test.tsx (#70).
});
