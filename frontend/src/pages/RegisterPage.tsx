import { useState, type SubmitEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { EMAIL_RULES, PASSWORD_RULES, USERNAME_RULES } from "../config";
import { useAuth } from "../context/AuthContext";

function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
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
      // Also signs the user in.
      await register({ username, email: email.trim(), password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-sm rounded-lg border border-charcoal-brown-200 bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-2xl font-bold">Create an account</h1>

      {error && (
        <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 font-medium">
          Username
          <input
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            minLength={USERNAME_RULES.minLength}
            maxLength={USERNAME_RULES.maxLength}
            pattern={USERNAME_RULES.pattern}
            title={USERNAME_RULES.hint}
            className="rounded border border-charcoal-brown-300 px-3 py-2 font-normal focus:border-periwinkle-500 focus:ring-2 focus:ring-periwinkle-200 focus:outline-none"
          />
          <small className="font-normal text-charcoal-brown-600">
            {USERNAME_RULES.minLength}–{USERNAME_RULES.maxLength} characters. {USERNAME_RULES.hint}
          </small>
        </label>
        <label className="flex flex-col gap-1 font-medium">
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={EMAIL_RULES.maxLength}
            className="rounded border border-charcoal-brown-300 px-3 py-2 font-normal focus:border-periwinkle-500 focus:ring-2 focus:ring-periwinkle-200 focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 font-medium">
          Password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={PASSWORD_RULES.minLength}
            maxLength={PASSWORD_RULES.maxLength}
            className="rounded border border-charcoal-brown-300 px-3 py-2 font-normal focus:border-periwinkle-500 focus:ring-2 focus:ring-periwinkle-200 focus:outline-none"
          />
          <small className="font-normal text-charcoal-brown-600">At least {PASSWORD_RULES.minLength} characters.</small>
        </label>
        <button
          type="submit"
          disabled={isSubmitting}
          className="cursor-pointer rounded bg-periwinkle-600 py-2 font-semibold text-white hover:bg-periwinkle-700 disabled:cursor-default disabled:opacity-60"
        >
          {isSubmitting ? "Creating account…" : "Register"}
        </button>
      </form>

      <p className="mt-4 text-sm">
        Already have an account?{" "}
        <Link to="/login" className="text-periwinkle-600 hover:underline">
          Log in
        </Link>
      </p>
    </section>
  );
}

export default RegisterPage;
