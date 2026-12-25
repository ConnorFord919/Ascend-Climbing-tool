import Button from "./Button";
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
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export default ConfirmDialog;
