import { forwardRef } from "react";

/**
 * Furret field grammar: size sm|md|lg at 44/48/56. Focus is drawn by the
 * `.ft-app :focus-visible` rule; the border turns pink on top of it.
 */
type Size = "sm" | "md" | "lg";

const SIZE: Record<Size, string> = {
  sm: "h-11 min-h-11 px-3.5 text-sm",
  md: "h-12 min-h-11 px-4 text-[0.9375rem]",
  lg: "h-14 px-5 text-base",
};

const AREA_SIZE: Record<Size, string> = {
  sm: "min-h-11 px-3.5 py-2 text-sm",
  md: "min-h-12 px-4 py-3 text-[0.9375rem]",
  lg: "min-h-14 px-5 py-3.5 text-base",
};

const BASE =
  "font-ft-ui border-ft w-full min-w-0 rounded-ft-pill border-ft-ink bg-white " +
  "shadow-ft-pop-sm placeholder:text-ft-placeholder focus:border-ft-pink " +
  "aria-[invalid=true]:border-ft-bad aria-[invalid=true]:shadow-[0_0_0_3px_rgb(var(--ft-pink-soft))] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

export const Input = forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & { size?: Size }
>(function Input({ size = "md", className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={`${BASE} ${SIZE[size]} ${className ?? ""}`}
      {...props}
    />
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { size?: Size }
>(function Textarea({ size = "md", className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      // A pill radius on a multi-line box clips the first and last lines.
      className={`${BASE} ${AREA_SIZE[size]} resize-y rounded-ft ${className ?? ""}`}
      {...props}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & { size?: Size }
>(function Select({ size = "md", className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={`${BASE} ${SIZE[size]} cursor-pointer font-bold ${className ?? ""}`}
      {...props}
    >
      {children}
    </select>
  );
});

/**
 * The boxier field used inside the editor's meta grid, where a row of eight
 * pill-shaped inputs would read as a pile of lozenges. Always the sm height (44px).
 */
export const MetaInput = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function MetaInput({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={[
        "font-ft-ui h-11 w-full rounded-ft-md border-ft-hair border-ft-ink bg-white",
        "px-3 text-sm placeholder:text-ft-placeholder focus:border-ft-pink aria-[invalid=true]:border-ft-bad",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className ?? "",
      ].join(" ")}
      {...props}
    />
  );
});
