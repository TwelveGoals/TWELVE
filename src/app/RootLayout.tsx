import { Outlet } from 'react-router';

// Top-level route. App screens render inside AppShell; sign-up and onboarding screens
// (coming in later sprints) render here without the navigation.
export function RootLayout() {
  return <Outlet />;
}
