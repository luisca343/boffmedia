import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Filled 40px text input with an accent underline; on keyboard focus the underline thickens and the scope outline shows. */
export const Field = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Field(
  { className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-t-ca-sm border-x-0 border-b-2 border-t-0 border-solid border-ca-accent bg-ca-search-bg px-[0.8125rem] text-[0.90625rem] text-ca-50 transition-[border-color,box-shadow] duration-[120ms] placeholder:text-ca-meta focus-visible:border-ca-accent-deep focus-visible:shadow-[0_2px_0_0_rgb(var(--ca-accent))] disabled:opacity-50",
        className,
      )}
      {...rest}
    />
  );
});
