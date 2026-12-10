import { Navigate, Outlet, useLocation } from "react-router-dom";

import { PageLoader } from "../components/ui/Feedback";
import { homeFor, useAuth } from "../contexts/AuthContext";
import type { Role } from "../types/api";

/**
 * Frontend route guard. The REAL protection is the backend (every API call is permission-checked);
 * this only keeps people out of screens they cannot use.
 */
export default function ProtectedRoute({ roles }: { roles: Role[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

/** Login/register pages: signed-in users are sent to their own home. */
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
