// Buttons on React Aria Components: primary, secondary, destructive and quiet, and 32-pixel icon buttons.
import { forwardRef, type ReactNode } from 'react';
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  Link as AriaLink,
  type LinkProps as AriaLinkProps,
  OverlayArrow,
  Tooltip,
  TooltipTrigger,
} from 'react-aria-components';

export type Variant = 'primary' | 'secondary' | 'destructive' | 'quiet' | 'soft';

const base =
  'inline-flex items-center justify-center gap-2 rounded-control font-semibold transition-colors duration-150 select-none whitespace-nowrap disabled:opacity-60 data-[disabled]:opacity-60';
const variants: Record<Variant, string> = {
  primary: 'bg-green text-ink hover:bg-green-strong hover:text-white data-[hovered]:bg-green-strong data-[hovered]:text-white',
  secondary: 'bg-surface text-ink ring-1 ring-inset ring-control hover:bg-page data-[hovered]:bg-page',
  destructive: 'bg-raspberry-text text-white hover:brightness-95 data-[hovered]:brightness-95',
  soft: 'bg-page text-ink hover:bg-line/60 data-[hovered]:bg-line/60',
  quiet: 'bg-transparent text-ink-muted hover:bg-page hover:text-ink data-[hovered]:bg-page data-[hovered]:text-ink',
};
const sizes = { md: 'h-11 px-4 text-body', sm: 'h-8 px-2.5 text-small' };

export function buttonClass(variant: Variant = 'secondary', size: 'md' | 'sm' = 'md', extra = '') {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export interface ButtonProps extends Omit<AriaButtonProps, 'className' | 'children'> {
  variant?: Variant;
  size?: 'md' | 'sm';
  className?: string;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className = '', children, ...props },
  ref,
) {
  return (
    <AriaButton ref={ref} {...props} className={buttonClass(variant, size, className)}>
      {children}
    </AriaButton>
  );
});

export function LinkButton({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: Omit<AriaLinkProps, 'className'> & { variant?: Variant; size?: 'md' | 'sm'; className?: string }) {
  return <AriaLink {...props} className={buttonClass(variant, size, className)} />;
}

export interface IconButtonProps extends Omit<AriaButtonProps, 'className' | 'children'> {
  label: string;
  children: ReactNode;
  className?: string;
  /** Shows the name as a tooltip on hover and focus. On by default. */
  tooltip?: boolean;
}

/** A 32 by 32 button with only an icon. Its name is its label and its tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, children, className = '', tooltip = true, ...props },
  ref,
) {
  const button = (
    <AriaButton
      ref={ref}
      aria-label={label}
      {...props}
      className={`inline-grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-page hover:text-ink data-[hovered]:bg-page data-[hovered]:text-ink data-[pressed]:bg-line ${className}`}
    >
      {children}
    </AriaButton>
  );
  if (!tooltip) return button;
  return (
    <TooltipTrigger delay={500} closeDelay={100}>
      {button}
      <Tooltip
        offset={6}
        className="rounded-lg bg-ink px-2 py-1 text-small text-white shadow-lifted data-[entering]:animate-in"
      >
        <OverlayArrow>
          <svg width={8} height={8} viewBox="0 0 8 8" className="fill-ink" aria-hidden>
            <path d="M0 0 L4 4 L8 0" />
          </svg>
        </OverlayArrow>
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
});
