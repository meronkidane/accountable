import { Menu as MenuIcon, Plus } from 'lucide-react';
import { Suspense, useState } from 'react';
import { Outlet } from 'react-router';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { FormsProvider, useForms } from '../sales/forms';
import { Button, IconButton } from '../ui/Button';
import { Loading } from '../ui/Skeleton';
import { useAnnouncement, useFocusTitleOnNavigate } from './a11y';
import { GlobalSearch } from './GlobalSearch';
import { ServerDownBanner } from './ServerDownBanner';
import { Navigation, Sidebar, Wordmark } from './Sidebar';

function MenuButton() {
  const [open, setOpen] = useState(false);
  return (
    <div className="wide:hidden">
      <IconButton label="Menu" tooltip={false} onPress={() => setOpen(true)} className="size-11 bg-surface">
        <MenuIcon aria-hidden size={20} strokeWidth={1.75} />
      </IconButton>
      <ModalOverlay isOpen={open} onOpenChange={setOpen} isDismissable className="fixed inset-0 z-50 bg-ink/40">
        <Modal className="h-full w-[17rem] max-w-[85vw] overflow-y-auto bg-page px-3 pt-6 pb-6 shadow-lifted outline-none">
          <Dialog aria-label="Menu" className="outline-none">
            <div className="mb-8 flex items-center justify-between">
              <Wordmark />
              <Button variant="quiet" size="sm" onPress={() => setOpen(false)}>
                Close
              </Button>
            </div>
            <Navigation onNavigate={() => setOpen(false)} />
          </Dialog>
        </Modal>
      </ModalOverlay>
    </div>
  );
}

function NewDealButton() {
  const forms = useForms();
  return (
    <Button variant="primary" onPress={() => forms.newDeal({})} className="shrink-0 px-3 sm:pr-[1.125rem] sm:pl-4">
      <Plus aria-hidden size={18} strokeWidth={2} />
      New deal
    </Button>
  );
}

function Announcer() {
  const text = useAnnouncement();
  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="announcer">
      {text}
    </div>
  );
}

export function AppShell() {
  useFocusTitleOnNavigate();
  return (
    <FormsProvider>
      <a href="#main" className="sr-only-focusable rounded-control bg-surface px-4 py-3 font-semibold text-ink shadow-lifted">
        Skip to main content
      </a>
      <div className="min-h-screen wide:grid wide:grid-cols-[13rem_minmax(0,1fr)]">
        <Sidebar />
        <div className="min-w-0 px-4 pb-10 sm:px-6 wide:pr-8 wide:pl-6">
          <header className="flex min-h-20 items-center gap-3 py-4">
            <MenuButton />
            <GlobalSearch />
            <div className="ml-auto">
              <NewDealButton />
            </div>
          </header>
          <ServerDownBanner />
          <main id="main" tabIndex={-1} className="outline-none">
            <Suspense fallback={<Loading label="Loading the page" lines={6} />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
      <Announcer />
    </FormsProvider>
  );
}
