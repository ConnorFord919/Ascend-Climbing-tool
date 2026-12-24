import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/AuthContext";

// Layout route for pages that need a signed-in user.
function ProtectedRoute() {
  const { isAuthenticated, isLoading, loadError } = useAuth();

  // On a page refresh the server is still being asked who is signed in; don't redirect yet.
  if (isLoading) {
    return <p className="text-charcoal-brown-600">Checking session…</p>;
  }

  // Not known to be signed out, so stay here. Layout shows the error and a Retry.
  if (loadError) {
    return null;
  }

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

export default ProtectedRoute;
