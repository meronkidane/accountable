// Moving a deal to Lost asks why. Cancel leaves the deal as it was (STAGE-5).
import { useState } from 'react';
import { Button } from '../../ui/Button';
import { Dialog, DialogActions } from '../../ui/Dialog';
import { RadioGroup } from '../../ui/fields';
import { LOST_REASONS, type LostReason } from '../stages';

export function LostReasonDialog({
  dealName,
  isOpen,
  onCancel,
  onConfirm,
}: {
  dealName: string;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: (reason: LostReason) => void;
}) {
  const [reason, setReason] = useState<LostReason | null>(null);
  const [error, setError] = useState<string | undefined>();
  const close = () => {
    setReason(null);
    setError(undefined);
    onCancel();
  };
  return (
    <Dialog isOpen={isOpen} onClose={close} title={`Why was ${dealName} lost?`} width="sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason) {
            setError('Choose why the deal was lost.');
            return;
          }
          const chosen = reason;
          setReason(null);
          setError(undefined);
          onConfirm(chosen);
        }}
      >
        <RadioGroup
          label="Lost reason"
          required
          options={LOST_REASONS.map((r) => ({ id: r.key, name: r.name }))}
          value={reason}
          onChange={(r) => {
            setReason(r);
            setError(undefined);
          }}
          error={error}
        />
        <DialogActions>
          <Button variant="secondary" onPress={close}>
            Cancel
          </Button>
          <Button variant="destructive" type="submit">
            Mark as lost
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
