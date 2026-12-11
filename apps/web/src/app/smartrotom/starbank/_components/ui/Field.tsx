import * as React from "react";
import { cn } from "@/lib/utils";
import { Ico } from "./icons";

export function Label({ className, children, ...rest }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn("mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted", className)} {...rest}>
      {children}
    </label>
  );
}

type Size = "sm" | "md" | "lg";

/** Same fixed heights as Button (32 / 40 / 48), so a field and a button side by side line up. */
const SIZE: Record<Size, string> = {
  sm: "h-8 px-2.5 text-[0.8125rem]",
  md: "h-10 px-3",
  lg: "h-12 px-3.5 text-[0.9375rem]",
};

// The scope-root `.sb-app :focus-visible` outline stays; the soft shadow ring is added on top.
const CONTROL =
  "w-full rounded-lg border border-sb-border-strong bg-sb-surface-2 text-sb-fg transition-[border-color,box-shadow] focus:border-sb-acc focus-visible:shadow-[0_0_0_3px_var(--sb-acc-soft)] disabled:pointer-events-none disabled:opacity-50";

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & { size?: Size };

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input({ className, size = "md", ...rest }, ref) {
  return <input ref={ref} className={cn(CONTROL, SIZE[size], className)} {...rest} />;
});

type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & { size?: Size };

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select({ className, size = "md", children, ...rest }, ref) {
  return (
    <span className={cn("relative block w-full", rest.disabled && "opacity-50")}>
      <select ref={ref} className={cn(CONTROL, SIZE[size], "appearance-none pr-9 disabled:opacity-100", className)} {...rest}>
        {children}
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sb-fg-muted">
        <Ico name="arrD" size={14} />
      </span>
    </span>
  );
});
