import { Navigate, Outlet } from 'react-router';
import { paths } from '@/app/paths';
import { useSession } from './session';
import { useRecordTermsAcceptance } from './terms';

// Route guards are for navigation only. The data itself is protected by RLS in the database.

// App screens: signed-in users with a verified email.
export function RequireAuth() {
  const { data: session, isPending } = useSession();
  useRecordTermsAcceptance(session);

  if (isPending) return null;
  if (!session) return <Navigate to={paths.signIn} replace />;
  // Staging and production require email confirmation, so this only guards a config change.
  if (!session.user.email_confirmed_at) return <Navigate to={paths.verifyEmail} replace />;
  return <Outlet />;
}

// Sign-in and verification screens: a verified, signed-in user goes home instead.
export function PublicOnly() {
  const { data: session, isPending } = useSession();

  if (isPending) return null;
  if (session?.user.email_confirmed_at) return <Navigate to={paths.home} replace />;
  return <Outlet />;
}
