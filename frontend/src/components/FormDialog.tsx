import { Dialog } from "radix-ui";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

type Props = {
  title: string;
  submitLabel: string;
  pending?: boolean;
  onClose: () => void;
  /** Resolves when the save has finished, so a second press can't start another. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  children: ReactNode;
};

/**
 * A phone's keyboard covers the foot of the screen without shrinking the page, on iOS at
 * least, so the full-screen form follows the part of the screen still showing, keeping Save
 * and the field being typed in above the keyboard.
 */
function useRoomAboveKeyboard() {
  // Radix mounts the dialog's content after this component, so it's followed as state.
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const visible = window.visualViewport;
    if (!visible || !content) return;
    function follow() {
      content!.style.setProperty("--shown-height", `${visible!.height}px`);
      content!.style.setProperty("--shown-top", `${visible!.offsetTop}px`);
    }
    // When the keyboard comes up, the field being typed in is brought into view. A scroll only
    // moves the form with the screen, so it never pulls a person back while they scroll.
    function fit() {
      follow();
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && content!.contains(focused)) focused.scrollIntoView({ block: "nearest" });
    }
    fit();
    visible.addEventListener("resize", fit);
    visible.addEventListener("scroll", follow);
    return () => {
      visible.removeEventListener("resize", fit);
      visible.removeEventListener("scroll", follow);
    };
  }, [content]);
  return setContent;
}

/**
 * A form in a dialog. In the compact layout it fills the screen, with the title and Cancel
 * pinned at the top and Save at the foot. The switch is CSS alone, so what's typed, its
 * errors and where it's scrolled to survive a turn of the device.
 */
export function FormDialog({ title, submitLabel, pending, onClose, onSubmit, children }: Props) {
  const saving = useRef(false);
  const content = useRoomAboveKeyboard();

  async function submit(event: FormEvent<HTMLFormElement>) {
    // React passes events up through portals, so without this, saving a dialog
    // opened from inside another form would submit that form too.
    event.stopPropagation();
    event.preventDefault();
    // The button only disables once the page redraws, which a quick second press
    // can beat. That would add the record twice.
    if (saving.current) return;
    saving.current = true;
    try {
      await onSubmit(event);
    } finally {
      saving.current = false;
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 grid animate-fade-in place-items-center overflow-y-auto bg-scrim md:p-6">
          {/*
           * Compact: fixed over the screen's visible part, a column of the title bar, the fields
           * scrolling, and Save. Cancel is placed in the title bar from the foot's row of buttons,
           * so there's one Cancel in every layout.
           */}
          <Dialog.Content
            ref={content}
            aria-describedby={undefined}
            className="max-md:fixed max-md:inset-x-0 max-md:top-[var(--shown-top,0px)] max-md:flex max-md:h-[var(--shown-height,100dvh)] max-md:flex-col max-md:bg-panel max-md:safe-x md:w-full md:max-w-[520px] md:rounded-panel md:bg-panel md:p-6 md:shadow-dialog"
          >
            <Dialog.Title className="flex-none py-3 pr-28 pl-4 text-[20px] leading-7 font-semibold max-md:pt-[max(12px,env(safe-area-inset-top))] max-md:shadow-[0_1px_0_var(--color-grid)] md:p-0">
              {title}
            </Dialog.Title>
            <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col md:mt-4">
              <div className="flex min-h-0 flex-1 flex-col gap-3.5 max-md:overflow-y-auto max-md:overscroll-contain max-md:px-4 max-md:py-4">
                {children}
              </div>
              <div className="flex flex-none justify-end gap-2 max-md:px-4 max-md:pt-3 max-md:pb-[max(12px,env(safe-area-inset-bottom))] max-md:shadow-[0_-1px_0_var(--color-grid)] md:mt-5.5">
                <button
                  type="button"
                  className="btn btn-secondary max-md:absolute max-md:top-[max(8px,calc(env(safe-area-inset-top)-4px))] max-md:right-4"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary max-md:w-full" disabled={pending}>
                  {submitLabel}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
