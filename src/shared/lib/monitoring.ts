import * as Sentry from '@sentry/react';
import type { Breadcrumb, ErrorEvent } from '@sentry/react';

// Error reports to Sentry (#105, decisions of 30.11): production only, and the minimum.
// - On only where VITE_SENTRY_DSN is set, which is Cloudflare's Production environment alone.
// - Sent: the error, where in the code, the screen's path, the browser and the release.
// - Never sent: who the user is (no email, name, id or IP), what she wrote, or any query
//   string or hash (a reset link carries its tokens in the hash). No session replay, no tracing.

// "https://example.com/reset-password?x=1#access_token=…" → "https://example.com/reset-password"
export function stripUrl(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  // Console lines can hold anything the app printed; the click targets are enough.
  if (crumb.category === 'console') return null;
  const data = crumb.data ? { ...crumb.data } : undefined;
  if (data) {
    for (const key of ['url', 'from', 'to']) {
      if (typeof data[key] === 'string') data[key] = stripUrl(data[key]);
    }
  }
  return { ...crumb, data };
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  if (event.request) {
    event.request = { url: event.request.url ? stripUrl(event.request.url) : undefined };
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .map(scrubBreadcrumb)
      .filter((crumb): crumb is Breadcrumb => crumb !== null);
  }
  return event;
}

// True when reports are on, so main.tsx adds React's error handlers only then (they replace
// React's own console messages, which staging and local work still need).
export function startMonitoring(): boolean {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return false;
  Sentry.init({
    dsn,
    environment: 'production',
    release: import.meta.env.VITE_RELEASE || undefined,
    // Sentry 11 collects much of this by default; everything about the user and her requests is off.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      databaseQueryData: false,
    },
    // Errors only: no tracing and no replay integrations are added.
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
  return true;
}

// For createRoot: errors React catches or cannot recover from also reach Sentry (a no-op when off).
export const reactErrorHandler = Sentry.reactErrorHandler;
