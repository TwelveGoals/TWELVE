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
const writes: { table: string; kind: 'insert' | 'update'; values: unknown }[] = [];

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
        writes.push({ table, kind: 'insert', values });
        return builder;
      };
      builder.update = (values: unknown) => {
        writes.push({ table, kind: 'update', values });
        return builder;
      };
      builder.single = () => Promise.resolve({ data: singles[table], error: null });
      builder.then = (resolve: (value: unknown) => unknown) =>
        resolve({ data: rows[table] ?? [], error: null });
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
    expect(screen.getByText('Time to finish · under 25 minutes')).toBeInTheDocument();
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
    expect(screen.getByText('זמן לסיום · פחות מ-25 דקות')).toBeInTheDocument();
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
