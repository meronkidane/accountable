import { Pencil, Trash2 } from 'lucide-react';
import { IconButton } from '../ui/Button';

export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      <IconButton label={`Edit ${name}`} onPress={onEdit}>
        <Pencil aria-hidden size={16} strokeWidth={1.75} />
      </IconButton>
      <IconButton label={`Delete ${name}`} onPress={onDelete}>
        <Trash2 aria-hidden size={16} strokeWidth={1.75} />
      </IconButton>
    </div>
  );
}

