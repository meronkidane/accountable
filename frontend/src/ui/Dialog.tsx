// A modal dialog: focus stays inside while it's open and goes back when it closes. Escape closes it.
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { IconButton } from './Button';

export function Dialog({
  isOpen,
  onClose,
  title,
  children,
  role = 'dialog',
  width = 'md',
  isDismissable = true,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  role?: 'dialog' | 'alertdialog';
  width?: 'sm' | 'md' | 'lg';
  isDismissable?: boolean;
}) {
  const widths = { sm: 'max-w-[28rem]', md: 'max-w-[36rem]', lg: 'max-w-[44rem]' };
  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      isDismissable={isDismissable}
      isKeyboardDismissDisabled={false}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 transition-opacity duration-150 data-[entering]:opacity-0 data-[exiting]:opacity-0 sm:items-center"
    >
      <Modal
        className={`my-auto w-full ${widths[width]} rounded-panel bg-surface shadow-lifted transition-transform duration-150 data-[entering]:scale-[0.98]`}
      >
        <AriaDialog role={role} className="relative p-6 outline-none">
          <div className="mb-4 flex items-start justify-between gap-4">
            <Heading slot="title" className="text-panel font-semibold">
              {title}
            </Heading>
            <IconButton label="Close" onPress={onClose} className="-mr-2 -mt-1" tooltip={false}>
              <X aria-hidden size={18} strokeWidth={1.75} />
            </IconButton>
          </div>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap justify-end gap-3">{children}</div>;
}
