import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Starbank «Cartera» control grammar: accent (cobalt, ink label) | gold (the confirm button) |
 * go (cobalt outline) | neutral | soft | ghost | bad, size sm|md|lg by
 * fixed height 32/40/48 (+ `iconOnly` for the square), `loading`, one disabled recipe.
 *
 * `glass` and `solid` are Starbank-only extras (not part of the shared grammar): they
 * are the two translucent / white buttons that sit on the navy hero balance card.
 * Use them only there.
 *
 * Focus is never suppressed here: the `.sb-app :focus-visible` rule at the scope root
 * draws the ring.
 */
type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "glass" | "solid" | "gold" | "go";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  accent: "bg-sb-cob text-sb-ink hover:bg-sb-cob-h active:translate-y-px",
  gold: "bg-sb-gold text-sb-ink hover:bg-sb-gold-h active:translate-y-px",
  go: "border-sb-cob bg-transparent text-sb-acc hover:bg-sb-acc-soft",
  neutral: "bg-sb-surface text-sb-fg border-sb-border-strong hover:bg-sb-surface-2",
  soft: "bg-sb-acc-soft text-sb-acc hover:brightness-95",
  ghost: "text-sb-fg-2 hover:bg-sb-surface-3 hover:text-sb-fg",
  // destructive: red stroke and label at rest, tinted on hover
  bad: "bg-sb-surface text-sb-neg border-sb-neg hover:bg-sb-neg-soft",
  glass: "bg-white/[0.13] text-white border-white/[0.22] backdrop-blur-[8px] hover:bg-white/[0.22]",
  solid: "bg-white text-sb-900 hover:bg-white/90",
};

const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-[0.78125rem]",
  md: "h-10 px-3.5 text-[0.84375rem]",
  lg: "h-12 px-[1.125rem] text-[0.90625rem]",
};

const ICON_SIZE: Record<Size, string> = {
  sm: "size-8 px-0",
  md: "size-10 px-0",
  lg: "size-12 px-0",
};

const BASE =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-transparent font-semibold no-underline transition-[background-color,border-color,color,box-shadow,transform,filter] duration-200";

type CommonProps = {
  variant?: Variant;
  size?: Size;
  /** Square button at the chosen height. Give it an `aria-label`. */
  iconOnly?: boolean;
  /** Pending action: keeps the width, hides the label, shows a spinner, sets aria-busy and blocks clicks. */
  loading?: boolean;
  className?: string;
  children?: React.ReactNode;
};

type ButtonAsButton = CommonProps & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type ButtonAsLink = CommonProps & { href: string; disabled?: boolean } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href">;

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

export function Button(props: ButtonAsButton | ButtonAsLink) {
  const { variant = "accent", size = "md", iconOnly = false, loading = false, className, children, disabled, ...rest } = props as ButtonAsLink;
  const cls = cn(
    BASE,
    VARIANT[variant],
    iconOnly ? ICON_SIZE[size] : SIZE[size],
    // Disabled: .5, no hover change, no pointer events. Loading keeps full colour.
    disabled && !loading && "opacity-50",
    (disabled || loading) && "pointer-events-none",
    className,
  );
  const content = loading ? (
    <>
      <Spinner />
      {/* Kept in flow, only hidden from sight: the width does not move and the name stays. */}
      <span className="inline-flex items-center justify-center gap-2 opacity-0">{children}</span>
    </>
  ) : (
    children
  );

  if ("href" in props && props.href != null) {
    const { href, onClick, ...anchorRest } = rest;
    const blocked = !!disabled || loading;
    const anchorProps = {
      ...(anchorRest as React.AnchorHTMLAttributes<HTMLAnchorElement>),
      "aria-disabled": blocked || undefined,
      "aria-busy": loading || undefined,
      tabIndex: blocked ? -1 : (anchorRest as React.AnchorHTMLAttributes<HTMLAnchorElement>).tabIndex,
      onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (blocked) {
          e.preventDefault();
          return;
        }
        (onClick as React.MouseEventHandler<HTMLAnchorElement> | undefined)?.(e);
      },
    };
    if (href.startsWith("/")) {
      return (
        <Link href={href} className={cls} {...anchorProps}>
          {content}
        </Link>
      );
    }
    return (
      <a href={href} className={cls} {...anchorProps}>
        {content}
      </a>
    );
  }

  return (
    <button className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}>
      {content}
    </button>
  );
}
