import type { ErrorEvent } from '@sentry/react';
import { scrubBreadcrumb, scrubEvent, startMonitoring, stripUrl } from './monitoring';

describe('error reports', () => {
  it('are off without a DSN (staging, previews, local)', () => {
    expect(startMonitoring()).toBe(false);
  });

  it('drop the query string and the hash, where reset links carry their tokens', () => {
    expect(stripUrl('https://twelvegoals.app/reset-password#access_token=abc&type=recovery')).toBe(
      'https://twelvegoals.app/reset-password',
    );
    expect(stripUrl('https://x.supabase.co/rest/v1/profiles?id=eq.123')).toBe(
      'https://x.supabase.co/rest/v1/profiles',
    );
    expect(stripUrl('/journey')).toBe('/journey');
  });

  it('never say who the user is, and keep only the page of the request', () => {
    const event = scrubEvent({
      type: undefined,
      user: { id: 'u-1', email: 'maya@example.com', ip_address: '1.2.3.4' },
      request: {
        url: 'https://twelvegoals.app/log?x=1',
        headers: { Cookie: 'a=b' },
        query_string: 'x=1',
      },
    } as ErrorEvent);
    expect(event.user).toBeUndefined();
    expect(event.request).toEqual({ url: 'https://twelvegoals.app/log' });
  });

  it('drop console lines and strip the addresses in the trail before the error', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'secret' })).toBeNull();
    expect(
      scrubBreadcrumb({
        category: 'fetch',
        data: { url: 'https://x.supabase.co/rest/v1/practice_logs?user_id=eq.u-1', method: 'GET' },
      }),
    ).toEqual({
      category: 'fetch',
      data: { url: 'https://x.supabase.co/rest/v1/practice_logs', method: 'GET' },
    });
    expect(
      scrubBreadcrumb({ category: 'navigation', data: { from: '/a?q=1', to: '/b#t=2' } }),
    ).toEqual({ category: 'navigation', data: { from: '/a', to: '/b' } });
  });
});
