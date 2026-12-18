import type { RouteObject } from 'react-router';
import { AccountClosedPage } from '@/features/auth/AccountClosedPage';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { CompleteAccountPage } from '@/features/auth/CompleteAccountPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import {
  PublicOnly,
  RequireAuth,
  RequireClosed,
  RequireProfilePending,
  RequireStoryAccess,
  RequireTermsPending,
  RequireTourAccess,
} from '@/features/auth/guards';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { SignInPage } from '@/features/auth/SignInPage';
import { SignUpPage } from '@/features/auth/SignUpPage';
import { TermsPage } from '@/features/auth/TermsPage';
import { VerifyEmailPage } from '@/features/auth/VerifyEmailPage';
import { CheckInPage } from '@/features/checkin/CheckInPage';
import { HomePage } from '@/features/home/HomePage';
import { ChooseSkillPage } from '@/features/journey/ChooseSkillPage';
import { ConfirmStepPage } from '@/features/journey/ConfirmStepPage';
import { GoalStepPage } from '@/features/journey/GoalStepPage';
import { JourneyPage } from '@/features/journey/JourneyPage';
import { MonthSummaryPage } from '@/features/journey/MonthSummaryPage';
import { MilestonesPage } from '@/features/milestones/MilestonesPage';
import { ProfileSetupPage } from '@/features/onboarding/ProfileSetupPage';
import { StoryPage } from '@/features/onboarding/StoryPage';
import { TourPage } from '@/features/onboarding/TourPage';
import { LogPracticePage } from '@/features/practice/LogPracticePage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { AdminPage } from '@/features/admin/AdminPage';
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
              { path: paths.forgotPassword, element: <ForgotPasswordPage /> },
            ],
          },
        ],
      },
      // Open to everyone, signed in or not: the terms (linked from the consent), and the new
      // password screen, which the reset link reaches already signed in.
      {
        element: <AuthLayout />,
        children: [{ path: paths.resetPassword, element: <ResetPasswordPage /> }],
      },
      // The terms read as a document, in the wider frame (#100).
      {
        element: <AuthLayout wide />,
        children: [{ path: paths.terms, element: <TermsPage /> }],
      },
      // A closed account: restore it, or sign out (#122).
      {
        element: <RequireClosed />,
        children: [
          {
            element: <AuthLayout />,
            children: [{ path: paths.accountClosed, element: <AccountClosedPage /> }],
          },
        ],
      },
      {
        element: <RequireTermsPending />,
        children: [
          {
            element: <AuthLayout />,
            children: [{ path: paths.completeAccount, element: <CompleteAccountPage /> }],
          },
        ],
      },
      {
        element: <RequireStoryAccess />,
        children: [
          {
            element: <AuthLayout wide />,
            children: [{ path: paths.story, element: <StoryPage /> }],
          },
        ],
      },
      {
        element: <RequireTourAccess />,
        children: [
          {
            element: <AuthLayout />,
            children: [{ path: paths.tour, element: <TourPage /> }],
          },
        ],
      },
      {
        element: <RequireProfilePending />,
        children: [
          {
            element: <AuthLayout />,
            children: [{ path: paths.profileSetup, element: <ProfileSetupPage /> }],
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
              { path: paths.journeySetup, element: <ChooseSkillPage /> },
              { path: paths.journeySetupGoal, element: <GoalStepPage /> },
              { path: paths.journeySetupConfirm, element: <ConfirmStepPage /> },
            ],
          },
          {
            element: <AppShell />,
            children: [
              { index: true, element: <HomePage /> },
              { path: paths.journey, element: <JourneyPage /> },
              { path: paths.monthSummary, element: <MonthSummaryPage /> },
              { path: paths.milestones, element: <MilestonesPage /> },
              { path: paths.profile, element: <ProfilePage /> },
              { path: paths.settings, element: <SettingsPage /> },
              { path: paths.admin, element: <AdminPage /> },
              { path: paths.logPractice, element: <LogPracticePage /> },
              { path: paths.checkIn, element: <CheckInPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
