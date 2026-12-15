import { Outlet } from 'react-router';
import { useProfileAddressSync } from '@/features/settings/addressSync';
import { useProfileThemeSync } from '@/features/settings/themeSync';
import { Backdrop } from '@/shared/ui/Backdrop';
import { TestClockBanner } from '@/shared/ui/TestClockBanner';

// Top-level route. App screens render inside AppShell; sign-up and onboarding screens
// (coming in later sprints) render here without the navigation.
export function RootLayout() {
  useProfileThemeSync();
  useProfileAddressSync();

  return (
    <>
      <Backdrop />
      <TestClockBanner />
      <Outlet />
    </>
  );
}
