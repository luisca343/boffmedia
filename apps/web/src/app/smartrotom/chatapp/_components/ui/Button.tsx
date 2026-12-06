import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * ChatApp control grammar: pills at three fixed heights (32/40/48), five variants,
 * one disabled recipe (.5), one loading recipe. The focus ring comes from the
 * `.ca-app :focus-visible` rule; nothing here suppresses it.
 */
type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  // filled with the derived deeper accent so the white label holds on every accent
  accent: "bg-ca-accent-deep text-ca-on-accent hover:brightness-[1.08]",
  neutral: "bg-ca-500/[.14] text-ca-100 hover:bg-ca-500/[.24]",
  soft: "bg-ca-accent/[.14] text-ca-accent-soft hover:bg-ca-accent/[.22]",
  ghost: "bg-transparent text-ca-accent-soft hover:bg-ca-accent/10",
  // reads as destructive at rest: red stroke + red label
  bad: "border-ca-error/60 bg-transparent text-ca-bad-ink hover:bg-ca-error/10",
};

const SIZE: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[0.8125rem]",
  md: "h-10 px-[1.125rem] text-[0.90625rem]",
  lg: "h-12 px-6 text-[0.96875rem]",
};

const BASE =
  "relative inline-flex select-none items-center justify-center gap-[0.4375rem] whitespace-nowrap rounded-[24px] border border-transparent font-semibold leading-none transition-[background-color,color,filter,transform] duration-[120ms] active:scale-[.97]";

type Common = {
  variant?: Variant;
  size?: Size;
  /** Pending action: label stays in flow (invisible), spinner centred, aria-busy, clicks stop. */
  loading?: boolean;
  className?: string;
  children?: ReactNode;
};
type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type AsLink = Common & { href: string; disabled?: boolean } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href">;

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

export function Button(props: AsButton | AsLink) {
  const { variant = "accent", size = "md", loading = false, className, children, ...rest } = props as AsLink;
  const disabled = (rest as { disabled?: boolean }).disabled;
  const cls = cn(
    BASE,
    VARIANT[variant],
    SIZE[size],
    // Disabled: .5, no hover, no pointer events. Loading keeps full colour.
    disabled && !loading && "opacity-50",
    (disabled || loading) && "pointer-events-none",
    className,
  );

  if ("href" in props && props.href != null) {
    const { href, disabled: _d, ...anchorRest } = rest;
    void _d;
    const Cmp = href.startsWith("/") ? Link : "a";
    return (
      <Cmp
        href={href}
        className={cls}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        {...(anchorRest as AnchorHTMLAttributes<HTMLAnchorElement>)}
      >
        {children}
      </Cmp>
    );
  }
  const { disabled: _b, ...buttonRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  void _b;
  return (
    <button
      type="button"
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...buttonRest}
    >
      {loading ? (
        <>
          <Spinner />
          <span className="inline-flex items-center justify-center gap-[0.4375rem] opacity-0">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
