import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "accent" | "neutral" | "soft" | "ghost" | "bad";
export type ButtonSize = "sm" | "md" | "lg";

// Notas control grammar: fixed heights 28/36/44, radius 9, Inter. Every variant keeps a
// 1px border (transparent where it has no stroke) so all five share one height. Focus is
// the scope-root `.nt-app :focus-visible` rule — nothing here suppresses it.
const BASE =
  "relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-nt-md border font-[550] transition-[background-color,border-color,color,filter,box-shadow] duration-[140ms] disabled:pointer-events-none disabled:opacity-50";

const VARIANT: Record<ButtonVariant, string> = {
  // Follows the runtime accent; dark ink (--nt-on-accent) on every accent.
  accent:
    "border-transparent bg-nt-accent text-nt-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/.2)] hover:brightness-[1.07] active:brightness-95",
  neutral:
    "border-nt-border-2 bg-nt-elevated text-nt-fg hover:bg-nt-hover-strong",
  soft: "border-transparent bg-nt-accent/15 text-nt-accent-fg hover:bg-nt-accent/25",
  ghost:
    "border-nt-border bg-nt-hover text-nt-fg-muted hover:bg-nt-hover-strong hover:text-nt-fg",
  // Reads as destructive at rest: red stroke + red label (darker red on light panels).
  bad: "border-nt-bad/60 bg-transparent text-nt-bad hover:bg-nt-bad/10 [[data-theme=light]_&]:text-red-700",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-7 px-3 text-[0.75rem]",
  md: "h-9 px-3.5 text-[0.84375rem]",
  lg: "h-11 px-5 text-[0.9375rem]",
};

const ICON_ONLY: Record<ButtonSize, string> = {
  sm: "w-7 px-0",
  md: "w-9 px-0",
  lg: "w-11 px-0",
};

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="pointer-events-none absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 animate-spin motion-reduce:animate-none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Button({
  variant = "accent",
  size = "md",
  iconOnly = false,
  loading = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Square at the chosen height. Give it an aria-label. */
  iconOnly?: boolean;
  /** Pending action: label stays in flow (width does not move), spinner centred, aria-busy, clicks off. */
  loading?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`${BASE} ${VARIANT[variant]} ${SIZE[size]} ${iconOnly ? ICON_ONLY[size] : ""} ${
        loading ? "pointer-events-none" : ""
      } ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <>
          <Spinner />
          <span className="inline-flex items-center justify-center gap-2 opacity-0">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

const ICON_SIZE: Record<ButtonSize, string> = {
  sm: "h-7 min-w-7 px-1",
  md: "h-9 min-w-9 px-1.5",
  lg: "h-11 min-w-11 px-2",
};

// Square chrome icon button (topnav, headers, toolbars): 28/36/44, md default.
export function IconButton({
  active,
  size = "md",
  className = "",
  children,
  type = "button",
  ...rest
}: {
  active?: boolean;
  size?: ButtonSize;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-nt-sm border border-transparent text-[0.8125rem] transition-[background-color,color] duration-[140ms] disabled:pointer-events-none disabled:opacity-50 ${
        ICON_SIZE[size]
      } ${
        active
          ? "bg-nt-accent/15 text-nt-accent-fg"
          : "text-nt-fg-muted hover:bg-nt-hover-strong hover:text-nt-fg"
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
