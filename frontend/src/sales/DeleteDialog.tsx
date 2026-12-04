// Every delete asks first, says what happens to linked records and that it can't be undone, or,
// when something is in the way, lists it with links (DEL-1 to DEL-3).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { client, errorMessage, unwrap, type Schemas } from '../lib/api/client';
import { count } from '../lib/format';
import { Button } from '../ui/Button';
import { Dialog, DialogActions } from '../ui/Dialog';
import { Loading } from '../ui/Skeleton';
import { keys } from './queryKeys';

export type DeleteKind = 'organization' | 'contact' | 'deal';
type DeleteCheck = Schemas['DeleteCheck'];

function checkFor(kind: DeleteKind, id: number) {
  switch (kind) {
    case 'organization':
      return unwrap(client.GET('/api/organizations/{org_id}/delete-check', { params: { path: { org_id: id } } }));
    case 'contact':
      return unwrap(client.GET('/api/contacts/{contact_id}/delete-check', { params: { path: { contact_id: id } } }));
    case 'deal':
      return unwrap(client.GET('/api/deals/{deal_id}/delete-check', { params: { path: { deal_id: id } } }));
  }
}

function deleteFor(kind: DeleteKind, id: number) {
  switch (kind) {
    case 'organization':
      return unwrap(client.DELETE('/api/organizations/{org_id}', { params: { path: { org_id: id } } }));
    case 'contact':
      return unwrap(client.DELETE('/api/contacts/{contact_id}', { params: { path: { contact_id: id } } }));
    case 'deal':
      return unwrap(client.DELETE('/api/deals/{deal_id}', { params: { path: { deal_id: id } } }));
  }
}

const plural = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;

/** "Its 4 activities will be deleted too." */
export function consequences(kind: DeleteKind, check: DeleteCheck): string | null {
  const parts: string[] = [];
  if (check.activities) parts.push(plural(check.activities, 'activity', 'activities'));
  if (kind === 'deal' && check.stage_changes) parts.push(plural(check.stage_changes, 'stage change', 'stage changes'));
  if (!parts.length) return null;
  const owner = kind === 'contact' ? 'Their' : 'Its';
  return `${owner} ${parts.join(' and ')} will be deleted too.`;
}

const blockedReason: Record<DeleteKind, string> = {
  organization: 'An organization can\'t be deleted while it has contacts or deals. Move or delete these first:',
  contact: 'A contact can\'t be deleted while they\'re the main contact on a deal. Give these deals another main contact first:',
  deal: '',
};

export function DeleteDialog({
  kind,
  id,
  name,
  isOpen,
  onClose,
  onDeleted,
}: {
  kind: DeleteKind;
  id: number;
  name: string;
  isOpen: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const check = useQuery({
    queryKey: keys.deleteCheck(kind, id),
    queryFn: () => checkFor(kind, id),
    enabled: isOpen,
    staleTime: 0,
    gcTime: 0,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocked = check.data && !check.data.can_delete;

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteFor(kind, id);
      onDeleted();
    } catch (e) {
      setError(errorMessage(e));
      await check.refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      role="alertdialog"
      width="sm"
      title={blocked ? `${name} can't be deleted yet` : `Delete ${name}?`}
    >
      {check.isLoading && <Loading label="Checking what this delete would do" lines={2} />}
      {check.isError && <p role="alert">{errorMessage(check.error)}</p>}
      {check.data && blocked && (
        <>
          <p>{blockedReason[kind]}</p>
          <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
            {check.data.blockers?.map((b) => (
              <li key={`${b.kind}-${b.id}`} className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-small text-ink-muted">{b.kind === 'contact' ? 'Contact' : 'Deal'}</span>
                <Link to={`/${b.kind}s/${b.id}`} onClick={onClose} className="font-medium text-cerulean-text underline">
                  {b.name}
                </Link>
              </li>
            ))}
          </ul>
          <DialogActions>
            <Button variant="secondary" onPress={onClose} autoFocus>
              Close
            </Button>
          </DialogActions>
        </>
      )}
      {check.data && !blocked && (
        <>
          {consequences(kind, check.data) && <p>{consequences(kind, check.data)}</p>}
          <p className={consequences(kind, check.data) ? 'mt-2' : ''}>This can't be undone.</p>
          {error && (
            <p role="alert" className="mt-3 font-medium text-raspberry-text">
              {error}
            </p>
          )}
          <DialogActions>
            <Button variant="secondary" onPress={onClose} autoFocus>
              Cancel
            </Button>
            <Button variant="destructive" onPress={confirm} isDisabled={busy}>
              Delete {kind}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
