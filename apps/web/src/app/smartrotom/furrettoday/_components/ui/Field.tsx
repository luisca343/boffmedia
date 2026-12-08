import { cloneElement, isValidElement, useId } from "react";

/**
 * A labelled control. The label is plain 13px/700 text (not caps). With `error`
 * the message renders under the control as `role="alert"` and the child gets
 * `aria-invalid` + `aria-describedby`, so the failure is announced and linked.
 */
export function Field({
  label,
  full = false,
  className,
  error,
  counter,
  children,
}: {
  label: string;
  full?: boolean;
  className?: string;
  /** Inline error text. Falsy hides it. */
  error?: string | null;
  /** Shows "n/max" beside the label. */
  counter?: { n: number; max: number };
  children: React.ReactNode;
}) {
  const errorId = useId();
  const control =
    error && isValidElement<Record<string, unknown>>(children)
      ? cloneElement(children, {
          "aria-invalid": true,
          "aria-describedby": errorId,
        })
      : children;

  return (
    <div className={[full ? "col-span-full" : "", className].filter(Boolean).join(" ") || undefined}>
      <label className="block">
        <span className="lt font-ft-ui mb-1.5 flex items-baseline justify-between gap-2 text-ft-ink">
          <span>{label}</span>
          {counter ? (
            <span
              className={`font-semibold tabular-nums ${
                counter.n > counter.max ? "text-ft-bad" : "text-ft-deck"
              }`}
            >
              {counter.n}/{counter.max}
            </span>
          ) : null}
        </span>
        {control}
      </label>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="font-ft-ui mt-1.5 text-sm font-bold leading-snug text-ft-bad"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The all-caps kicker used on its own, outside a form. */
export function Eyebrow({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={[
        "font-ft-ui text-xs font-extrabold uppercase tracking-[0.18em]",
        className ?? "text-ft-pink-ink",
      ].join(" ")}
    >
      {children}
    </div>
  );
}

/** Small uppercase metadata: bylines, dates, read times. */
export function Meta({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={[
        "font-ft-ui text-[0.8125rem] font-medium uppercase tracking-[0.04em]",
        className ?? "text-ft-ink/70",
      ].join(" ")}
    >
      {children}
    </span>
  );
}
