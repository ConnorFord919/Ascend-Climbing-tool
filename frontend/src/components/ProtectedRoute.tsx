import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/AuthContext";

// Layout route for pages that need a signed-in user.
function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  // On a page refresh the stored token is still being checked; don't redirect yet.
  if (isLoading) {
    return <p className="text-charcoal-brown-600">Checking session…</p>;
  }

  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

export default ProtectedRoute;
