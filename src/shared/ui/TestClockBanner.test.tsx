import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { appNow } from '@/shared/lib/clock';
import i18n from '@/shared/lib/i18n';
import { supabase } from '@/shared/lib/supabase';
import { TestClockBanner } from './TestClockBanner';

vi.mock('@/shared/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

function clockReports(data: unknown) {
  vi.mocked(supabase.rpc).mockResolvedValue({ data, error: null } as never);
}

function renderBanner() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TestClockBanner />
    </QueryClientProvider>,
  );
}

describe('appNow', () => {
  const real = Date.UTC(2026, 10, 4, 12, 0);

  it('is the real time when the clock is off', () => {
    expect(appNow(undefined, real).getTime()).toBe(real);
    expect(appNow({ enabled: false, offsetSeconds: 3600 }, real).getTime()).toBe(real);
  });

  it('adds the shift when the clock is on', () => {
    expect(appNow({ enabled: true, offsetSeconds: 3600 }, real).getTime()).toBe(real + 3_600_000);
  });
});

describe('TestClockBanner', () => {
  beforeEach(() => i18n.changeLanguage('en'));

  it('shows the shifted time while the clock is moved', async () => {
    clockReports({ enabled: true, offset_seconds: 86_400 * 26 });
    renderBanner();
    expect(await screen.findByRole('status')).toHaveTextContent('Test clock:');
  });

  it('shows nothing when the clock is off', async () => {
    clockReports({ enabled: false, offset_seconds: 0 });
    renderBanner();
    await vi.waitFor(() => expect(supabase.rpc).toHaveBeenCalled());
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows nothing on staging when the clock is not moved', async () => {
    clockReports({ enabled: true, offset_seconds: 0 });
    renderBanner();
    await vi.waitFor(() => expect(supabase.rpc).toHaveBeenCalled());
    expect(screen.queryByRole('status')).toBeNull();
  });
});
