import { AlertDialog } from "radix-ui";
import { useRef } from "react";

type Props = {
  title: string;
  message: string | null;
  /** The counts couldn't be read, so the real ones can't be given. */
  checkFailed?: boolean;
  confirmLabel: string;
  pending?: boolean;
  /** Resolves when the delete has finished, so a second press can't start another. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

const CHECK_FAILED = "Couldn't check what's linked, so this can't be deleted right now.";

export function ConfirmDelete({ title, message, checkFailed, confirmLabel, pending, onConfirm, onClose }: Props) {
  const deleting = useRef(false);

  async function confirm() {
    // The button only disables once the page redraws, which a quick second press can beat.
    if (deleting.current) return;
    deleting.current = true;
    try {
      await onConfirm();
    } finally {
      deleting.current = false;
    }
  }

  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        {/* The window less 16px either side on a phone. A long warning scrolls rather than being cut off. */}
        <AlertDialog.Overlay className="fixed inset-0 z-40 grid animate-fade-in place-items-center bg-scrim p-4 md:p-6">
          <AlertDialog.Content className="max-h-full w-full max-w-[460px] overflow-y-auto rounded-panel bg-panel p-5 shadow-dialog md:p-6">
            <AlertDialog.Title className="line-clamp-2 text-[20px] leading-7 font-semibold break-words">
              {title}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 min-h-10">
              {message ?? (checkFailed ? CHECK_FAILED : "Checking what's linked…")}
            </AlertDialog.Description>
            {/* Cancel has the focus when it opens, as Radix gives it. On a phone Delete sits above it, both full width. */}
            <div className="mt-5 flex flex-col-reverse gap-4 md:flex-row md:justify-end md:gap-2">
              <AlertDialog.Cancel className="btn btn-secondary max-md:w-full">Cancel</AlertDialog.Cancel>
              <button
                type="button"
                className="btn btn-danger max-md:w-full"
                disabled={pending || message === null}
                onClick={confirm}
              >
                {confirmLabel}
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Overlay>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
