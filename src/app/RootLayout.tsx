import { Outlet } from 'react-router';
import { useProfileThemeSync } from '@/features/settings/themeSync';
import { useGlassSheen } from '@/shared/lib/glassSheen';
import { Backdrop } from '@/shared/ui/Backdrop';
import { TestClockBanner } from '@/shared/ui/TestClockBanner';

// Top-level route. App screens render inside AppShell; sign-up and onboarding screens
// (coming in later sprints) render here without the navigation.
export function RootLayout() {
  useProfileThemeSync();
  useGlassSheen();

  return (
    <>
      <Backdrop />
      <TestClockBanner />
      <Outlet />
    </>
  );
}
