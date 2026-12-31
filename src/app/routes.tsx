import type { ComponentType } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import { AuthLayout } from '@/features/auth/AuthLayout';
import {
  PublicOnly,
  RequireAuth,
  RequireClosed,
  RequireProfilePending,
  RequireStoryAccess,
  RequireTermsPending,
  RequireTourAccess,
} from '@/features/auth/guards';
import { NotFoundPage } from './NotFoundPage';
import { paths } from './paths';
import { RootLayout } from './RootLayout';
import { AppShell } from './shell/AppShell';

// Each screen is its own file, so the first visit downloads only the frame and the screen it lands
// on. Guards and layouts stay in the main file. Once that screen is up, the rest load quietly in
// the background (preloadScreens), so moving between screens stays instant (#47, Miri 21.12).
type Screens = Record<string, ComponentType>;
const loaders: Array<() => Promise<Screens>> = [];
const page = (load: () => Promise<Screens>, name: string) => {
  loaders.push(load);
  return async () => ({ Component: (await load())[name] });
};

/** Loads every screen's file in the background. A file already loaded is not fetched again. */
export function preloadScreens() {
  for (const load of loaders) void load().catch(() => undefined);
}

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
              {
                path: paths.signIn,
                lazy: page(() => import('@/features/auth/SignInPage'), 'SignInPage'),
              },
              {
                path: paths.signUp,
                lazy: page(() => import('@/features/auth/SignUpPage'), 'SignUpPage'),
              },
              {
                path: paths.verifyEmail,
                lazy: page(() => import('@/features/auth/VerifyEmailPage'), 'VerifyEmailPage'),
              },
              {
                path: paths.forgotPassword,
                lazy: page(
                  () => import('@/features/auth/ForgotPasswordPage'),
                  'ForgotPasswordPage',
                ),
              },
            ],
          },
        ],
      },
      // Open to everyone, signed in or not: the terms (linked from the consent), and the new
      // password screen, which the reset link reaches already signed in.
      {
        element: <AuthLayout />,
        children: [
          {
            path: paths.resetPassword,
            lazy: page(() => import('@/features/auth/ResetPasswordPage'), 'ResetPasswordPage'),
          },
        ],
      },
      // The terms read as a document, in the wider frame (#100).
      {
        element: <AuthLayout wide />,
        children: [
          { path: paths.terms, lazy: page(() => import('@/features/auth/TermsPage'), 'TermsPage') },
        ],
      },
      // A closed account: restore it, or sign out (#122).
      {
        element: <RequireClosed />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              {
                path: paths.accountClosed,
                lazy: page(() => import('@/features/auth/AccountClosedPage'), 'AccountClosedPage'),
              },
            ],
          },
        ],
      },
      {
        element: <RequireTermsPending />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              {
                path: paths.completeAccount,
                lazy: page(
                  () => import('@/features/auth/CompleteAccountPage'),
                  'CompleteAccountPage',
                ),
              },
            ],
          },
        ],
      },
      {
        element: <RequireStoryAccess />,
        children: [
          {
            element: <AuthLayout wide />,
            children: [
              {
                path: paths.story,
                lazy: page(() => import('@/features/onboarding/StoryPage'), 'StoryPage'),
              },
            ],
          },
        ],
      },
      {
        element: <RequireTourAccess />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              {
                path: paths.tour,
                lazy: page(() => import('@/features/onboarding/TourPage'), 'TourPage'),
              },
            ],
          },
        ],
      },
      {
        element: <RequireProfilePending />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              {
                path: paths.profileSetup,
                lazy: page(
                  () => import('@/features/onboarding/ProfileSetupPage'),
                  'ProfileSetupPage',
                ),
              },
            ],
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          // Journey setup: full-screen steps without the app's navigation (mockups 4 and 5).
          {
            element: <AuthLayout wide />,
            children: [
              {
                path: paths.journeySetup,
                lazy: page(() => import('@/features/journey/ChooseSkillPage'), 'ChooseSkillPage'),
              },
              {
                path: paths.journeySetupGoal,
                lazy: page(() => import('@/features/journey/GoalStepPage'), 'GoalStepPage'),
              },
              {
                path: paths.journeySetupConfirm,
                lazy: page(() => import('@/features/journey/ConfirmStepPage'), 'ConfirmStepPage'),
              },
            ],
          },
          {
            element: <AppShell />,
            children: [
              { index: true, lazy: page(() => import('@/features/home/HomePage'), 'HomePage') },
              {
                path: paths.journey,
                lazy: page(() => import('@/features/journey/JourneyPage'), 'JourneyPage'),
              },
              {
                path: paths.monthSummary,
                lazy: page(() => import('@/features/journey/MonthSummaryPage'), 'MonthSummaryPage'),
              },
              {
                path: paths.milestones,
                lazy: page(() => import('@/features/milestones/MilestonesPage'), 'MilestonesPage'),
              },
              {
                // No profile screen yet: the old address opens settings (30.12).
                path: paths.profile,
                element: <Navigate to={paths.settings} replace />,
              },
              {
                path: paths.settings,
                lazy: page(() => import('@/features/settings/SettingsPage'), 'SettingsPage'),
              },
              {
                path: paths.admin,
                lazy: page(() => import('@/features/admin/AdminPage'), 'AdminPage'),
              },
              {
                path: paths.logPractice,
                lazy: page(() => import('@/features/practice/LogPracticePage'), 'LogPracticePage'),
              },
              {
                path: paths.checkIn,
                lazy: page(() => import('@/features/checkin/CheckInPage'), 'CheckInPage'),
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
