import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/AuthContext";

// Layout route for pages that need a signed-in user.
function ProtectedRoute() {
  const { isAuthenticated, isLoading, loadError } = useAuth();

  // Not known to be signed out, so stay here. Layout shows AppLoader, or the error and a Retry.
  if (isLoading || loadError) {
    return null;
  }

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

export default ProtectedRoute;
