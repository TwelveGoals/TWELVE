import type { Session } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from '@/app/paths';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/routes';
import { TERMS_VERSION } from '@/features/auth/terms';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';

const updateProfile = vi.fn();
// Null: a new user. A date: watching the story again.
let storySeenAt: string | null = null;
// The later steps (tour and profile): open for a new user, done for someone watching again.
let laterStepsDone = false;

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    // The test clock is off, as everywhere but staging.
    rpc: vi.fn(() => Promise.resolve({ data: { enabled: false, offset_seconds: 0 }, error: null })),
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () =>
          Promise.resolve({
            data:
              table === 'profiles'
                ? [
                    {
                      story_seen_at: storySeenAt,
                      tour_done_at: laterStepsDone ? '2026-11-01T00:00:00Z' : null,
                      username: laterStepsDone ? 'ana' : null,
                    },
                  ]
                : [{ terms_version: TERMS_VERSION }],
            error: null,
          }),
      }),
      update: (values: unknown) => ({
        eq: (column: string, value: unknown) => updateProfile(values, column, value),
      }),
    })),
  },
}));

function renderStory() {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: 'user-1', email_confirmed_at: '2026-11-01T00:00:00Z' },
      } as Session,
    },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  const router = createMemoryRouter(routes, { initialEntries: [paths.story] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

function reducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
  })) as unknown as typeof window.matchMedia;
}

// The stations start lighting up only when they scroll into view. Tests decide when that happens.
let scrollIntoView = () => {};
class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    scrollIntoView = () =>
      act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never));
  }
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  updateProfile.mockResolvedValue({ error: null });
  storySeenAt = null;
  laterStepsDone = false;
  reducedMotion(false);
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await i18n.changeLanguage('en');
});

// Typing advances one letter per render, so time moves in steps a little longer than one letter.
async function wait(ms: number) {
  for (let passed = 0; passed < ms; passed += 70) {
    await act(() => vi.advanceTimersByTimeAsync(70));
  }
}

const hiddenStations = () => screen.queryAllByRole('button', { name: /^\d+\. Reveal / });

describe('inspiration story', () => {
  it('tells the story in text first, before the stations', async () => {
    renderStory();
    // Screen readers get the whole opening at once, while it types out on screen.
    expect(
      await screen.findByRole('heading', { level: 1, name: /What can you learn in one year/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('November 1, 2016. Twelve months, twelve skills.')).toBeInTheDocument();
    expect(hiddenStations()).toHaveLength(12);
  });

  it('waits for the opening to type out and for the stations to be in view', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderStory();
    await screen.findAllByRole('button', { name: /^\d+\. Reveal / });
    scrollIntoView();
    await wait(2000);
    expect(hiddenStations()).toHaveLength(12);
    await wait(17000);
    expect(hiddenStations().length).toBeLessThan(12);
    expect(
      screen.getByRole('button', { name: /^November 2016: .*\. Reached$/ }),
    ).toBeInTheDocument();
  });

  it('"continue" appears only after all 12 months', async () => {
    renderStory();
    fireEvent.click(await screen.findByRole('button', { name: /^\d+\. Reveal March 2017$/ }));
    expect(screen.queryByRole('button', { name: "Now it's your turn" })).not.toBeInTheDocument();
  });

  it('can be skipped straight to the ending (#103)', async () => {
    renderStory();
    fireEvent.click(await screen.findByRole('button', { name: 'Skip' }));
    expect(screen.getByRole('heading', { name: '11 out of 12' })).toBeInTheDocument();
    expect(hiddenStations()).toHaveLength(0);
    expect(screen.getByRole('button', { name: "Now it's your turn" })).toBeInTheDocument();
    // Once at the ending, the skip is gone.
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
  });

  it('reveals a tapped month and every month before it', async () => {
    renderStory();
    fireEvent.click(await screen.findByRole('button', { name: /^\d+\. Reveal January 2017$/ }));
    expect(
      screen.getByRole('button', {
        name: 'November 2016: Memorize the order of a shuffled deck, all 52 cards, in under 2 minutes. Reached',
      }),
    ).toBeInTheDocument();
    expect(hiddenStations()).toHaveLength(9);
    expect(screen.getByText("Solve a Rubik's cube in under 20 seconds")).toBeInTheDocument();
    expect(screen.getByText('3 / 12')).toBeInTheDocument();
  });

  it('ends with 11 of 12 after the last month is read, then saves the step on "continue"', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const router = renderStory();
    fireEvent.click(await screen.findByRole('button', { name: /^\d+\. Reveal October 2017$/ }));
    expect(screen.getByText('Not reached')).toBeInTheDocument();
    // The ending waits until October's text is typed out.
    expect(screen.queryByRole('heading', { name: '11 out of 12' })).not.toBeInTheDocument();
    await wait(9000);
    expect(screen.getByRole('heading', { name: '11 out of 12' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Now it's your turn" })).not.toBeInTheDocument();
    await wait(17000);
    fireEvent.click(screen.getByRole('button', { name: "Now it's your turn" }));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        { story_seen_at: expect.any(String) },
        'id',
        'user-1',
      ),
    );
    // On to the next onboarding step.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Your journey' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.tour);
  });

  it('stays on the story and shows an error when saving fails', async () => {
    updateProfile.mockResolvedValue({ error: { code: '500' } });
    reducedMotion(true);
    renderStory();
    fireEvent.click(await screen.findByRole('button', { name: "Now it's your turn" }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
  });

  it('can be watched again, and then "continue" saves nothing', async () => {
    storySeenAt = '2026-11-01T00:00:00Z';
    laterStepsDone = true;
    reducedMotion(true);
    const router = renderStory();
    fireEvent.click(await screen.findByRole('button', { name: "Now it's your turn" }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.home);
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('shows everything at once for reduced motion', async () => {
    reducedMotion(true);
    renderStory();
    expect(await screen.findByRole('button', { name: "Now it's your turn" })).toBeInTheDocument();
    expect(hiddenStations()).toHaveLength(0);
  });

  it('is told in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    reducedMotion(true);
    renderStory();
    expect(await screen.findByRole('heading', { name: '11 מתוך 12' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'עכשיו התור שלך' })).toBeInTheDocument();
  });
});
