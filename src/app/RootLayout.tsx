import { useEffect } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { useProfileAddressSync } from '@/features/settings/addressSync';
import { useProfileThemeSync } from '@/features/settings/themeSync';
import { Backdrop } from '@/shared/ui/Backdrop';
import { TestClockBanner } from '@/shared/ui/TestClockBanner';
import { preloadScreens } from './routes';

// Top-level route. App screens render inside AppShell; sign-up and onboarding screens
// (coming in later sprints) render here without the navigation.
export function RootLayout() {
  useProfileThemeSync();
  useProfileAddressSync();

  // After the first screen is up and the browser is idle, the other screens load in the
  // background (#47). Not on a connection that asked to save data.
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    if (saveData) return;
    const start = () => preloadScreens();
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(start, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 2000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <>
      <Backdrop />
      <TestClockBanner />
      <Outlet />
      {/* A new screen opens at its top; going back returns to where the user was (pre-launch
          check, 31.12, Miri). */}
      <ScrollRestoration />
    </>
  );
}
