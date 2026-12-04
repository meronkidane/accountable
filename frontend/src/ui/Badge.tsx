import type { ReactNode } from 'react';

export function Badge({ children, tint, alert }: { children: ReactNode; tint?: string; alert?: boolean }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-tiny font-semibold whitespace-nowrap ${
        alert ? 'bg-raspberry-text text-white' : 'text-ink'
      }`}
      style={alert ? undefined : { background: tint ?? 'var(--color-page)' }}
    >
      {children}
    </span>
  );
}

export function Dot({ color, size = 9 }: { color: string; size?: number }) {
  return (
    <span aria-hidden className="inline-block shrink-0 rounded-full" style={{ background: color, width: size, height: size }} />
  );
}
