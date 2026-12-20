import { useState, type SubmitEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";

// Set by RegisterPage when it redirects here after a successful sign-up.
interface LoginLocationState {
  registeredUsername?: string;
}

function LoginPage() {
  const { login, isAuthenticated, isSessionExpired } = useAuth();
  const navigate = useNavigate();
  const registeredUsername = (useLocation().state as LoginLocationState | null)?.registeredUsername;

  const [username, setUsername] = useState(registeredUsername ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login({ username, password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-sm rounded-lg border border-charcoal-brown-200 bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-2xl font-bold">Log in</h1>

      {isSessionExpired && !registeredUsername && !error && (
        <p role="status" className="mb-4 rounded bg-charcoal-brown-100 px-3 py-2">
          Your session has expired. Please log in again.
        </p>
      )}
      {registeredUsername && !error && (
        <p className="mb-4 rounded bg-frozen-water-100 px-3 py-2 text-frozen-water-900">
          Account created for {registeredUsername}. Log in below.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}

      {/* No length rules here: these are credentials being checked, not new data. */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 font-medium">
          Username
          <input
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="rounded border border-charcoal-brown-300 px-3 py-2 font-normal focus:border-periwinkle-500 focus:ring-2 focus:ring-periwinkle-200 focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 font-medium">
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="rounded border border-charcoal-brown-300 px-3 py-2 font-normal focus:border-periwinkle-500 focus:ring-2 focus:ring-periwinkle-200 focus:outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={isSubmitting}
          className="cursor-pointer rounded bg-periwinkle-600 py-2 font-semibold text-white hover:bg-periwinkle-700 disabled:cursor-default disabled:opacity-60"
        >
          {isSubmitting ? "Logging in…" : "Log in"}
        </button>
      </form>

      <p className="mt-4 text-sm">
        No account?{" "}
        <Link to="/register" className="text-periwinkle-600 hover:underline">
          Register
        </Link>
      </p>
    </section>
  );
}

export default LoginPage;
