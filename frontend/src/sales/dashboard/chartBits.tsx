// What the charts share: colors from the tokens, mono axis figures, and the tooltip box (3.7).
import type { ReactNode } from 'react';

export const INK = '#073b4c';
export const INK_MUTED = '#456c79';
export const LINE = '#cdd8db';
export const GREEN = '#06d6a0';
export const GREEN_STRONG = '#009d75';
export const GREEN_TINT = '#d7f8f0';

export const AXIS_TICK = { fill: INK_MUTED, fontSize: 12, fontFamily: 'JetBrains Mono Variable, ui-monospace, monospace' };

export function TooltipBox({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-card bg-surface px-3 py-2 text-small text-ink shadow-lifted">
      <p className="font-semibold">{title}</p>
      <div className="num mt-0.5">{children}</div>
    </div>
  );
}
