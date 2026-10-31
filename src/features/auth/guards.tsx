import { Navigate, Outlet } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from './session';
import { useTermsStatus } from './terms';

// Route guards are for navigation only. The data itself is protected by RLS in the database.

// Signed in, email verified, and where the terms stand. Undefined while loading.
function useAccess() {
  const { data: session, isPending } = useSession();
  const terms = useTermsStatus(session);

  if (isPending) return undefined;
  if (!session) return 'signed-out';
  // Staging and production require email confirmation, so this only guards a config change.
  if (!session.user.email_confirmed_at) return 'unverified';
  if (terms.isPending) return undefined;
  // If the check fails, the complete-account screen shows the error when the user tries again.
  return terms.data?.accepted ? 'ready' : 'needs-terms';
}

// App screens: signed-in users with a verified email who accepted the current terms.
export function RequireAuth() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'needs-terms') return <Navigate to={paths.completeAccount} replace />;
  return <Outlet />;
}

// The complete-account screen: only while the current terms are not accepted yet.
export function RequireTermsPending() {
  const access = useAccess();

  if (access === undefined) return null;
  if (access === 'signed-out') return <Navigate to={paths.signIn} replace />;
  if (access === 'unverified') return <Navigate to={paths.verifyEmail} replace />;
  if (access === 'ready') return <Navigate to={paths.home} replace />;
  return <Outlet />;
}

// Sign-in and verification screens: a verified, signed-in user goes home instead.
export function PublicOnly() {
  const { data: session, isPending } = useSession();

  if (isPending) return null;
  if (session?.user.email_confirmed_at) return <Navigate to={paths.home} replace />;
  return <Outlet />;
}
