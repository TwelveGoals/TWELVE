import { Navigate, Outlet } from 'react-router';
import { paths } from '@/app/paths';
import { useOnboarding } from '@/features/onboarding/onboarding';
import { useSession } from './session';
import { useTermsStatus } from './terms';

// Route guards are for navigation only. The data itself is protected by RLS in the database.

// Signed in, email verified, where the terms stand, and the next onboarding step.
// Undefined while loading. Flow order: complete account, story, tour and profile (#36), home.
function useAccess() {
  const { data: session, isPending } = useSession();
  const terms = useTermsStatus(session);
  const onboarding = useOnboarding(session);

  if (isPending) return undefined;
  if (!session) return 'signed-out';
  // Staging and production require email confirmation, so this only guards a config change.
  if (!session.user.email_confirmed_at) return 'unverified';
  if (terms.isPending) return undefined;
  // If the check fails, the complete-account screen shows the error when the user tries again.
  if (!terms.data?.accepted) return 'needs-terms';
  if (onboarding.isPending) return undefined;
  // If the check fails the app opens anyway: the story is not worth blocking the account over.
  if (onboarding.data && !onboarding.data.storySeen) return 'needs-story';
  return 'ready';
}

// App screens: signed-in users with a verified email who accepted the current terms
// and finished onboarding.
export function RequireAuth() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'needs-terms') return <Navigate to={paths.completeAccount} replace />;
  if (access === 'needs-story') return <Navigate to={paths.story} replace />;
  return <Outlet />;
}

// The complete-account screen: only while the current terms are not accepted yet.
export function RequireTermsPending() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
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
  if (access === 'needs-terms') return <Navigate to={paths.completeAccount} replace />;
  return <Outlet />;
}

// Sign-in and verification screens: a verified, signed-in user goes home instead.
export function PublicOnly() {
  const { data: session, isPending } = useSession();

  if (isPending) return null;
  if (session?.user.email_confirmed_at) return <Navigate to={paths.home} replace />;
  return <Outlet />;
}
