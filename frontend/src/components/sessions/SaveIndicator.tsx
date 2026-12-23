import type { SaveStatus } from "../../hooks/useAutosave";

interface SaveIndicatorProps {
  status: SaveStatus;
  error: string;
  onRetry: () => void;
}

function SaveIndicator({ status, error, onRetry }: SaveIndicatorProps) {
  if (status === "error") {
    return (
      <span role="alert" className="text-sm text-red-700">
        Not saved: {error}{" "}
        <button type="button" onClick={onRetry} className="cursor-pointer font-semibold underline">
          Retry
        </button>
      </span>
    );
  }

  return (
    <span className="text-sm text-charcoal-brown-600">
      {status === "saving" && "Saving…"}
      {status === "saved" && "Saved"}
    </span>
  );
}

export default SaveIndicator;
