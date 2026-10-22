vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({})) }));
vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');

const { readSupabaseEnv } = await import('./supabase');

describe('readSupabaseEnv', () => {
  it('returns trimmed values when both are set', () => {
    expect(
      readSupabaseEnv({
        VITE_SUPABASE_URL: ' https://x.supabase.co ',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc',
      }),
    ).toEqual({ url: 'https://x.supabase.co', key: 'sb_publishable_abc' });
  });

  it('names the missing variables', () => {
    expect(() => readSupabaseEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toThrow(
      /Missing VITE_SUPABASE_PUBLISHABLE_KEY/,
    );
    expect(() => readSupabaseEnv({})).toThrow(
      /Missing VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY/,
    );
  });

  it('refuses a secret key', () => {
    expect(() =>
      readSupabaseEnv({
        VITE_SUPABASE_URL: 'https://x.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc',
      }),
    ).toThrow(/secret key/);
  });
});
