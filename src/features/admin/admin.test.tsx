import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { isPickable, type Skill } from '@/features/journey/journeySetup';
import i18n from '@/shared/lib/i18n';
import { AdminPage } from './AdminPage';

const sent: { table: string; values: unknown; id: unknown }[] = [];
let admin = true;

vi.mock('@/features/auth/session', () => ({
  useSession: () => ({ data: { user: { id: 'admin-1' } } }),
}));

vi.mock('@/features/notifications/Bell', () => ({ Bell: () => null }));

const music = { id: 'cat-music', code: 'music', name_he: 'מוזיקה', name_en: 'Music' };
const strength = { id: 'cat-strength', code: 'strength', name_he: 'כוח', name_en: 'Strength' };
const skill = (over: Record<string, unknown>) => ({
  code: null,
  category_id: music.id,
  name_he: null,
  name_en: null,
  description_he: null,
  description_en: null,
  default_metric_type: null,
  default_target: null,
  default_unit_id: null,
  is_light: false,
  suggested_by: 'u-2',
  created_at: '2027-01-10T10:00:00Z',
  ...over,
});
const TABLES: Record<string, unknown[]> = {
  skill_categories: [music, strength],
  units: [
    {
      id: 'unit-sec',
      code: 'seconds',
      metric_type: 'duration',
      name_he: 'שניות',
      name_en: 'seconds',
    },
  ],
  skills: [
    skill({ id: 'sug-1', name_he: 'יוקללה', status: 'pending' }),
    skill({ id: 'sug-2', name_en: 'Hand stand', status: 'pending', category_id: strength.id }),
    skill({
      id: 'lib-1',
      code: 'handstand',
      category_id: strength.id,
      name_he: 'עמידת ידיים',
      name_en: 'Handstand',
      description_he: 'לעמוד על הידיים',
      description_en: 'Hold a handstand',
      default_metric_type: 'duration',
      default_target: 30,
      default_unit_id: 'unit-sec',
      status: 'published',
      suggested_by: null,
    }),
  ],
  feedback: [
    {
      id: 'fb-1',
      kind: 'bug',
      message: 'The ring is upside down',
      route: '/home',
      language: 'en',
      created_at: '2027-01-12T10:00:00Z',
      handled_at: null,
    },
  ],
};

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: () => Promise.resolve({ data: admin, error: null }),
    from: (table: string) => ({
      select: () => {
        const result = Promise.resolve({ data: TABLES[table], error: null });
        return { order: () => result };
      },
      update: (values: unknown) => ({
        eq: (_column: string, id: unknown) => {
          sent.push({ table, values, id });
          return Promise.resolve({ error: null });
        },
      }),
    }),
  },
}));

function renderAdmin() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/settings" element={<p>Settings page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  sent.length = 0;
  admin = true;
  await i18n.changeLanguage('en');
});

describe('the admin screen (#123)', () => {
  it('is for admins only', async () => {
    admin = false;
    renderAdmin();
    expect(await screen.findByText('Settings page')).toBeInTheDocument();
  });

  it('shows what is waiting and the first suggestion, with what is missing', async () => {
    renderAdmin();
    expect(await screen.findByText('2 waiting, one at a time')).toBeInTheDocument();
    expect(screen.getByText('suggestions waiting').previousSibling).toHaveTextContent('2');
    expect(screen.getByText('new feedback').previousSibling).toHaveTextContent('1');
    expect(screen.getByText('יוקללה', { selector: 'p' })).toBeInTheDocument();
  });

  it('says what blocks publishing, and sends nothing', async () => {
    renderAdmin();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish to the library' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Fill in before publishing: Name in English, Description in Hebrew, Description in English, the default goal.',
    );
    expect(sent).toEqual([]);
  });

  it('publishes once both languages and the goal are filled in', async () => {
    renderAdmin();
    await screen.findByText('2 waiting, one at a time');
    fireEvent.change(screen.getByLabelText(/Name in English/), { target: { value: 'Ukulele' } });
    fireEvent.change(screen.getByLabelText(/Description in Hebrew/), {
      target: { value: 'לנגן שיר שלם' },
    });
    fireEvent.change(screen.getByLabelText(/Description in English/), {
      target: { value: 'Play a whole song' },
    });
    fireEvent.change(screen.getByLabelText(/Default goal/), { target: { value: 'done' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish to the library' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      table: 'skills',
      id: 'sug-1',
      values: expect.objectContaining({
        status: 'published',
        name_he: 'יוקללה',
        name_en: 'Ukulele',
        default_metric_type: 'done',
        default_target: null,
      }),
    });
  });

  it('merges a suggestion with a library skill', async () => {
    renderAdmin();
    fireEvent.click(await screen.findByRole('button', { name: 'Later' }));
    expect(await screen.findByText('Hand stand', { selector: 'p' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Already in the library' }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the skill it is the same as.');
    fireEvent.change(screen.getByLabelText('The same as which skill?'), {
      target: { value: 'lib-1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() =>
      expect(sent).toEqual([
        { table: 'skills', id: 'sug-2', values: { status: 'merged', merged_into: 'lib-1' } },
      ]),
    );
  });

  it('edits and hides a library skill', async () => {
    renderAdmin();
    const library = (await screen.findByRole('heading', { name: 'The library' })).closest(
      'section',
    )!;
    fireEvent.click(within(library).getByRole('button', { name: /Handstand/ }));
    fireEvent.click(within(library).getByRole('button', { name: 'Hide from the library' }));
    await waitFor(() =>
      expect(sent).toEqual([{ table: 'skills', id: 'lib-1', values: { status: 'hidden' } }]),
    );
  });

  it('marks feedback handled', async () => {
    renderAdmin();
    expect(await screen.findByText('The ring is upside down')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Handled' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      table: 'feedback',
      id: 'fb-1',
      values: { handled_at: expect.any(String) },
    });
  });
});

describe('choosing a skill after an admin acted (#123)', () => {
  const base = { suggested_by: 'u-1' } as Skill;
  it('offers the library and the user’s own waiting suggestions only', () => {
    expect(isPickable({ ...base, status: 'published' }, 'u-2')).toBe(true);
    expect(isPickable({ ...base, status: 'pending' }, 'u-1')).toBe(true);
    expect(isPickable({ ...base, status: 'pending' }, 'u-2')).toBe(false);
    expect(isPickable({ ...base, status: 'hidden' }, 'u-1')).toBe(false);
    expect(isPickable({ ...base, status: 'merged' }, 'u-1')).toBe(false);
    expect(isPickable({ ...base, status: 'rejected' }, 'u-1')).toBe(false);
  });
});
