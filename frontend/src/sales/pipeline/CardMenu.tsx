import { MoreHorizontal } from 'lucide-react';
import { Button as AriaButton } from 'react-aria-components';
import { Menu, MenuItem, MenuSeparator, SubMenu } from '../../ui/Menu';
import { STAGES, type StageKey } from '../stages';

export function CardMenu({
  name,
  stage,
  canMoveUp,
  canMoveDown,
  onMoveTo,
  onMoveUp,
  onMoveDown,
  onEdit,
  onDelete,
}: {
  name: string;
  stage: StageKey;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveTo: (stage: StageKey) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Menu
      label={`Actions for ${name}`}
      trigger={
        <AriaButton
          aria-label={`More actions for ${name}`}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted outline-none hover:bg-page hover:text-ink data-[focus-visible]:outline-2 data-[focus-visible]:outline-solid data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-focus"
        >
          <MoreHorizontal aria-hidden size={16} strokeWidth={1.75} />
        </AriaButton>
      }
    >
      <SubMenu label="Move to">
        {STAGES.filter((s) => s.key !== stage).map((s) => (
          <MenuItem key={s.key} onAction={() => onMoveTo(s.key)}>
            {s.name}
          </MenuItem>
        ))}
      </SubMenu>
      <MenuItem onAction={onMoveUp} isDisabled={!canMoveUp}>
        Move up
      </MenuItem>
      <MenuItem onAction={onMoveDown} isDisabled={!canMoveDown}>
        Move down
      </MenuItem>
      <MenuSeparator />
      <MenuItem onAction={onEdit}>Edit</MenuItem>
      <MenuItem onAction={onDelete} destructive>
        Delete
      </MenuItem>
    </Menu>
  );
}
