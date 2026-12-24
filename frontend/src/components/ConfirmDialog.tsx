import Dialog from "./Dialog";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  // Called for every way of closing it, including after onConfirm.
  onClose: () => void;
}

// Asks before something is deleted or ended. Used instead of the browser's own confirm popup.
function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <Dialog label={title} onClose={onClose}>
      <div className="rounded-lg bg-white p-5 text-charcoal-brown-900 shadow-sm">
        <h2 className="mb-2 text-xl font-bold wrap-break-word">{title}</h2>
        <p className="mb-5 wrap-break-word text-charcoal-brown-600">{message}</p>
        <div className="flex justify-end gap-3">
          {/* First, so it gets the focus and a stray Enter deletes nothing. */}
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-charcoal-brown-300 px-4 py-2 font-semibold hover:bg-charcoal-brown-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className="cursor-pointer rounded bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default ConfirmDialog;
