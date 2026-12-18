import { Navigate, Outlet } from 'react-router';
import { paths } from '@/app/paths';
import { useOnboarding } from '@/features/onboarding/onboarding';
import { useClosedAccount } from './account';
import { useSession } from './session';
import { useTermsStatus } from './terms';

// Route guards are for navigation only. The data itself is protected by RLS in the database.

// Signed in, email verified, where the terms stand, and the next onboarding step.
// Undefined while loading. Flow order: complete account, story, tour, profile, home (#30, #36).
function useAccess() {
  const { data: session, isPending } = useSession();
  const closed = useClosedAccount(session);
  const terms = useTermsStatus(session);
  const onboarding = useOnboarding(session);

  if (isPending) return undefined;
  if (!session) return 'signed-out';
  // Staging and production require email confirmation, so this only guards a config change.
  if (!session.user.email_confirmed_at) return 'unverified';
  // A closed account sees only the restore screen (#122). If the check fails, the app opens as usual.
  if (closed.isPending) return undefined;
  if (closed.data) return 'closed';
  if (terms.isPending) return undefined;
  // If the check fails, the complete-account screen shows the error when the user tries again.
  if (!terms.data?.accepted) return 'needs-terms';
  if (onboarding.isPending) return undefined;
  // If the check fails the app opens anyway: onboarding is not worth blocking the account over.
  if (onboarding.data && !onboarding.data.storySeen) return 'needs-story';
  if (onboarding.data && !onboarding.data.tourDone) return 'needs-tour';
  if (onboarding.data && !onboarding.data.profileDone) return 'needs-profile';
  return 'ready';
}

// App screens: signed-in users with a verified email who accepted the current terms
// and finished onboarding.
export function RequireAuth() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'closed') return <Navigate to={paths.accountClosed} replace />;
  if (access === 'needs-terms') return <Navigate to={paths.completeAccount} replace />;
  if (access === 'needs-story') return <Navigate to={paths.story} replace />;
  if (access === 'needs-tour') return <Navigate to={paths.tour} replace />;
  if (access === 'needs-profile') return <Navigate to={paths.profileSetup} replace />;
  return <Outlet />;
}

// The complete-account screen: only while the current terms are not accepted yet.
export function RequireTermsPending() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'closed') return <Navigate to={paths.accountClosed} replace />;
  if (access !== 'needs-terms') return <Navigate to={paths.home} replace />;
  return <Outlet />;
}

// The inspiration story: shown once right after the terms, and open again later to watch it again
// (for example from the first tour step, after a hasty "continue").
export function RequireStoryAccess() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'closed') return <Navigate to={paths.accountClosed} replace />;
  if (access === 'needs-terms') return <Navigate to={paths.completeAccount} replace />;
  return <Outlet />;
}

// The tour: after the story, and open again later to go through it again.
export function RequireTourAccess() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'closed') return <Navigate to={paths.accountClosed} replace />;
  if (access === 'needs-terms') return <Navigate to={paths.completeAccount} replace />;
  if (access === 'needs-story') return <Navigate to={paths.story} replace />;
  return <Outlet />;
}

// Username and privacy: once, after the tour. Later changes belong in settings.
export function RequireProfilePending() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'closed') return <Navigate to={paths.accountClosed} replace />;
  if (access === 'needs-terms') return <Navigate to={paths.completeAccount} replace />;
  if (access === 'needs-story') return <Navigate to={paths.story} replace />;
  if (access === 'needs-tour') return <Navigate to={paths.tour} replace />;
  // Done: on to journey setup, the next step after the profile (decision of 10.11). Setup itself
  // sends a user whose journey has begun to the journey page.
  if (access === 'ready') return <Navigate to={paths.journeySetup} replace />;
  return <Outlet />;
}

// The restore screen (#122): only while the account is closed.
export function RequireClosed() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access !== 'closed') return <Navigate to={paths.home} replace />;
  return <Outlet />;
}

// Sign-in and verification screens: a verified, signed-in user goes home instead.
export function PublicOnly() {
  const { data: session, isPending } = useSession();

  if (isPending) return null;
  if (session?.user.email_confirmed_at) return <Navigate to={paths.home} replace />;
  return <Outlet />;
}
