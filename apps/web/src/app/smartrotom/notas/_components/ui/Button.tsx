import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "accent" | "neutral" | "soft" | "ghost" | "bad";
export type ButtonSize = "sm" | "md" | "lg";

// Rotulador control grammar (design/styles.css .btn): 36px at rest, sm 30, lg 44, radius 8, 1px stroke on
// every variant so the five share one height. At m-phone the hit area grows to 42/36. Focus is the
// scope-root `.nt-app :focus-visible` rule: nothing here suppresses it.
const BASE =
  "relative inline-flex shrink-0 select-none items-center justify-center gap-[7px] whitespace-nowrap rounded-[8px] border font-semibold transition-[background-color,transform] duration-[120ms] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";

const VARIANT: Record<ButtonVariant, string> = {
  // The one primary action per surface: --nt-btn (ink in light, the marker in dark).
  accent: "border-transparent bg-nt-btn text-nt-btn-ink hover:brightness-[1.18] [[data-theme=dark]_&]:hover:brightness-[.93]",
  neutral: "border-nt-line2 bg-nt-raise text-nt-ink hover:bg-nt-hover-strong active:bg-nt-press",
  soft: "border-transparent bg-nt-pen-soft text-nt-pen hover:brightness-95",
  ghost: "border-transparent bg-transparent text-nt-ink hover:bg-nt-hover-strong active:bg-nt-press",
  bad: "border-nt-bad bg-transparent text-nt-bad hover:bg-nt-bad-soft",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-[30px] px-2.5 text-[13px] m-phone:h-9",
  md: "h-9 px-[13px] text-[13.5px] m-phone:h-[42px]",
  lg: "h-11 px-4 text-[14.5px]",
};

const ICON_ONLY: Record<ButtonSize, string> = {
  sm: "w-[30px] px-0 m-phone:w-9",
  md: "w-9 px-0 m-phone:w-[42px]",
  lg: "w-11 px-0",
};

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="pointer-events-none absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 animate-nt-spin motion-reduce:animate-none"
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
  sm: "h-7 min-w-7 px-1 m-phone:h-10 m-phone:min-w-10",
  md: "h-[34px] min-w-[34px] px-1.5 m-phone:h-[42px] m-phone:min-w-[42px]",
  lg: "h-11 min-w-11 px-2",
};

// Square chrome icon button (`.ib`): 28/34/44, 42 at m-phone. `active` = pen-soft with pen ink.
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
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[8px] border border-transparent text-[13px] transition-colors duration-[120ms] disabled:cursor-not-allowed disabled:opacity-40 ${
        ICON_SIZE[size]
      } ${
        active
          ? "bg-nt-pen-soft text-nt-pen"
          : "text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink active:bg-nt-press"
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
