// Opens the add and edit forms, and the delete dialog, from anywhere: the top bar, a table, a
// record's page or a pipeline column. After a save, a message confirms it and every sales query refreshes.
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { announce } from '../app/a11y';
import { useToday } from '../lib/useToday';
import { Dialog } from '../ui/Dialog';
import { Loading } from '../ui/Skeleton';
import type { ContactRow } from './contacts/api';
import { ContactForm } from './contacts/ContactForm';
import type { DealRow, DealSaved } from './deals/api';
import { DealForm } from './deals/DealForm';
import { DeleteDialog, type DeleteKind } from './DeleteDialog';
import { useOrganization } from './organizations/api';
import { OrganizationForm } from './organizations/OrganizationForm';
import { refreshAfterChange } from './queryKeys';
import type { StageKey } from './stages';

interface Ref {
  id: number;
  name: string;
}

type Open =
  | { kind: 'deal'; deal?: DealRow; organization?: Ref; contact?: Ref; stage?: StageKey; link: boolean }
  | { kind: 'contact'; contact?: ContactRow; organization?: Ref; link: boolean }
  | { kind: 'organization'; organizationId?: number; link: boolean }
  | { kind: 'delete'; what: DeleteKind; id: number; name: string; onDeleted?: () => void };

interface Forms {
  newDeal: (defaults: { organization?: Ref; contact?: Ref; stage?: StageKey }, options?: { link?: boolean }) => void;
  editDeal: (deal: DealRow) => void;
  newContact: (defaults: { organization?: Ref }, options?: { link?: boolean }) => void;
  editContact: (contact: ContactRow) => void;
  newOrganization: (options?: { link?: boolean }) => void;
  editOrganization: (id: number) => void;
  remove: (what: DeleteKind, id: number, name: string, onDeleted?: () => void) => void;
}

const FormsContext = createContext<Forms | null>(null);

export function useForms(): Forms {
  const forms = useContext(FormsContext);
  if (!forms) throw new Error('useForms needs a FormsProvider');
  return forms;
}

/** "Deal added." with a way to open it, announced politely. */
export function confirmSaved(message: string, action?: { label: string; onClick: () => void }) {
  toast.success(message, action ? { action } : undefined);
  announce(message);
}

function OrganizationEdit({ id, onSaved, onCancel }: { id: number; onSaved: () => void; onCancel: () => void }) {
  const org = useOrganization(id);
  if (!org.data) return <Loading lines={3} />;
  return <OrganizationForm organization={org.data} onSaved={onSaved} onCancel={onCancel} />;
}

export function FormsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const today = useToday();
  const close = useCallback(() => setOpen(null), []);

  const forms = useMemo<Forms>(
    () => ({
      newDeal: (d, o) => setOpen({ kind: 'deal', ...d, link: o?.link ?? true }),
      editDeal: (deal) => setOpen({ kind: 'deal', deal, link: false }),
      newContact: (d, o) => setOpen({ kind: 'contact', ...d, link: o?.link ?? true }),
      editContact: (contact) => setOpen({ kind: 'contact', contact, link: false }),
      newOrganization: (o) => setOpen({ kind: 'organization', link: o?.link ?? true }),
      editOrganization: (organizationId) => setOpen({ kind: 'organization', organizationId, link: false }),
      remove: (what, id, name, onDeleted) => setOpen({ kind: 'delete', what, id, name, onDeleted }),
    }),
    [],
  );

  const saved = async () => {
    setOpen(null);
    await refreshAfterChange(queryClient);
  };

  const dealSaved = (result: DealSaved, editing: boolean, link: boolean) => {
    const { deal, new_customer } = result;
    void saved();
    const won = deal.stage === 'won' && new_customer;
    const message = won
      ? `${deal.name} won. ${new_customer.name} is now a customer.`
      : editing
        ? 'Deal saved.'
        : 'Deal added.';
    confirmSaved(message, !editing && link ? { label: 'Open deal', onClick: () => navigate(`/deals/${deal.id}`) } : undefined);
  };

  return (
    <FormsContext.Provider value={forms}>
      {children}
      <Dialog
        isOpen={open?.kind === 'deal'}
        onClose={close}
        title={open?.kind === 'deal' && open.deal ? `Edit ${open.deal.name}` : 'New deal'}
        width="lg"
      >
        {open?.kind === 'deal' && (
          <DealForm
            today={today}
            dealId={open.deal?.id}
            initial={
              open.deal
                ? {
                    name: open.deal.name,
                    organization_id: open.deal.organization.id,
                    contact_id: open.deal.contact.id,
                    stage: open.deal.stage,
                    value: open.deal.value,
                    probability: open.deal.probability,
                    close_date: open.deal.close_date,
                    lost_reason: open.deal.lost_reason ?? null,
                  }
                : open.stage
                  ? { stage: open.stage }
                  : undefined
            }
            organization={open.deal?.organization ?? open.organization}
            contact={open.deal?.contact ?? open.contact}
            onSaved={(r) => dealSaved(r, !!open.deal, open.link)}
            onCancel={close}
          />
        )}
      </Dialog>
      <Dialog
        isOpen={open?.kind === 'contact'}
        onClose={close}
        title={open?.kind === 'contact' && open.contact ? `Edit ${open.contact.name}` : 'New contact'}
        width="lg"
      >
        {open?.kind === 'contact' && (
          <ContactForm
            contact={open.contact}
            organization={open.organization}
            onCancel={close}
            onSaved={(c) => {
              void saved();
              confirmSaved(
                open.contact ? 'Contact saved.' : 'Contact added.',
                !open.contact && open.link ? { label: 'Open contact', onClick: () => navigate(`/contacts/${c.id}`) } : undefined,
              );
            }}
          />
        )}
      </Dialog>
      <Dialog
        isOpen={open?.kind === 'organization'}
        onClose={close}
        title={open?.kind === 'organization' && open.organizationId ? 'Edit organization' : 'New organization'}
        width="lg"
      >
        {open?.kind === 'organization' &&
          (open.organizationId ? (
            <OrganizationEdit
              id={open.organizationId}
              onCancel={close}
              onSaved={() => {
                void saved();
                confirmSaved('Organization saved.');
              }}
            />
          ) : (
            <OrganizationForm
              onCancel={close}
              onSaved={(org) => {
                void saved();
                confirmSaved(
                  'Organization added.',
                  open.link ? { label: 'Open organization', onClick: () => navigate(`/organizations/${org.id}`) } : undefined,
                );
              }}
            />
          ))}
      </Dialog>
      {open?.kind === 'delete' && (
        <DeleteDialog
          kind={open.what}
          id={open.id}
          name={open.name}
          isOpen
          onClose={close}
          onDeleted={() => {
            const after = open.onDeleted;
            setOpen(null);
            const noun = open.what === 'organization' ? 'Organization' : open.what === 'contact' ? 'Contact' : 'Deal';
            confirmSaved(`${noun} deleted.`);
            after?.();
            // The deleted record's own queries would only answer 404 now.
            const plural = `${open.what}s`;
            void refreshAfterChange(queryClient, {
              except: [
                ['sales', plural, open.id],
                ['sales', 'timeline', open.what, open.id],
                ['sales', 'delete-check'],
              ],
            });
          }}
        />
      )}
    </FormsContext.Provider>
  );
}
