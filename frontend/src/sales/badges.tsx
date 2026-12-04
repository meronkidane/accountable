// Badges always write their word, so color is never the only signal (A11Y-5).
import { Clock } from 'lucide-react';
import { Badge, Dot } from '../ui/Badge';
import { STAGE, STATUS, type StageKey, type StatusKey } from './stages';

export function StageBadge({ stage }: { stage: StageKey }) {
  const s = STAGE[stage];
  return (
    <Badge tint={s.tint}>
      <Dot color={s.mark} />
      {s.name}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: StatusKey }) {
  const s = STATUS[status];
  return (
    <Badge tint={s.tint}>
      <Dot color={s.mark} />
      {s.name}
    </Badge>
  );
}

export function LateBadge() {
  return (
    <Badge alert>
      <Clock aria-hidden size={13} strokeWidth={2} />
      Late
    </Badge>
  );
}

export function OverdueBadge() {
  return (
    <Badge alert>
      <Clock aria-hidden size={13} strokeWidth={2} />
      Overdue
    </Badge>
  );
}

export function DueTodayBadge() {
  return <Badge tint="var(--color-marigold-tint)">Due today</Badge>;
}

export function StageName({ stage }: { stage: StageKey }) {
  const s = STAGE[stage];
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold">
      <Dot color={s.mark} />
      {s.name}
    </span>
  );
}
