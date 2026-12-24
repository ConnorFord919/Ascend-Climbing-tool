import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import ConfirmDialog from "../ConfirmDialog";

// Ends the user's session on every device, below the account form.
function LogoutEverywhereSection() {
  const { logoutEverywhere } = useAuth();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setError(null);
    setIsSubmitting(true);
    try {
      // On success the user is signed out, which leaves this page.
      await logoutEverywhere();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log out everywhere.");
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mt-6 rounded-lg border border-charcoal-brown-200 bg-white p-6 shadow-sm">
      <h2 className="mb-2 text-xl font-bold">Log out everywhere</h2>
      <p className="mb-4 text-charcoal-brown-600">
        Logs you out here and on every other device.
      </p>
      {error && (
        <p role="alert" className="mb-4 rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        disabled={isSubmitting}
        className="cursor-pointer rounded border border-charcoal-brown-300 px-4 py-2 font-semibold hover:bg-charcoal-brown-50 disabled:cursor-default disabled:opacity-60"
      >
        {isSubmitting ? "Logging out…" : "Log out everywhere"}
      </button>
      {isConfirming && (
        <ConfirmDialog
          title="Log out everywhere?"
          message="You will need to log in again on every device, including this one."
          confirmLabel="Log out"
          onConfirm={() => void handleConfirm()}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </section>
  );
}

export default LogoutEverywhereSection;
