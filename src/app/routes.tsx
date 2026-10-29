import type { RouteObject } from 'react-router';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { PublicOnly, RequireAuth } from '@/features/auth/guards';
import { SignInPage } from '@/features/auth/SignInPage';
import { SignUpPage } from '@/features/auth/SignUpPage';
import { TermsPage } from '@/features/auth/TermsPage';
import { VerifyEmailPage } from '@/features/auth/VerifyEmailPage';
import { HomePage } from '@/features/home/HomePage';
import { JourneyPage } from '@/features/journey/JourneyPage';
import { MilestonesPage } from '@/features/milestones/MilestonesPage';
import { LogPracticePage } from '@/features/practice/LogPracticePage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { NotFoundPage } from './NotFoundPage';
import { paths } from './paths';
import { RootLayout } from './RootLayout';
import { AppShell } from './shell/AppShell';

// Single source of truth for every URL in the app, including access rules (added per feature).
export const routes: RouteObject[] = [
  {
    path: paths.home,
    element: <RootLayout />,
    children: [
      {
        element: <PublicOnly />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: paths.signIn, element: <SignInPage /> },
              { path: paths.signUp, element: <SignUpPage /> },
              { path: paths.verifyEmail, element: <VerifyEmailPage /> },
            ],
          },
        ],
      },
      // Open to everyone, signed in or not (linked from the sign-up consent).
      {
        element: <AuthLayout />,
        children: [{ path: paths.terms, element: <TermsPage /> }],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <HomePage /> },
              { path: paths.journey, element: <JourneyPage /> },
              { path: paths.milestones, element: <MilestonesPage /> },
              { path: paths.profile, element: <ProfilePage /> },
              { path: paths.settings, element: <SettingsPage /> },
              { path: paths.logPractice, element: <LogPracticePage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
