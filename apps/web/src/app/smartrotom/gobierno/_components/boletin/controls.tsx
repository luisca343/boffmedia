import type { ButtonHTMLAttributes, ReactNode } from "react"
import { Icon, type IconName } from "./Icon"

/** Tiny class joiner; the kit has no clsx dependency of its own. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ")
}

export type ButtonTone = "pri" | "civ" | "qui" | "dan"

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  /** `pri` ink fill, `civ` green fill, `qui` quiet text, `dan` red outline. Omit for the plain outline. */
  tone?: ButtonTone
  size?: "sm" | "lg"
  icon?: IconName
  /** Shows the spinner, disables the control and marks it busy. */
  loading?: boolean
  className?: string
}

/** The kit button. A rank-locked one stays visible and disabled: pair it with `<Why>`. */
export function Button({ tone, size, icon, loading, disabled, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx("btn", tone, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="spin" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  )
}

/** A square icon-only button. The label is mandatory: there is no visible text. */
export function IconButton({
  icon,
  label,
  className,
  type = "button",
  ...rest
}: { icon: IconName; label: string; className?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "aria-label">) {
  return (
    <button type={type} className={cx("x", className)} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  )
}

export interface ChipOption {
  id: string
  label: ReactNode
  count?: number
}

/** One filter chip: underlined when pressed, with an optional count. */
export function Chip({
  pressed,
  count,
  children,
  ...rest
}: { pressed: boolean; count?: number; children: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "aria-pressed">) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} {...rest}>
      {children}
      {count !== undefined && <span className="n">{count}</span>}
    </button>
  )
}

/** A row of chips where exactly one is on. `label` names the group for screen readers. */
export function ChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ChipOption[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <Chip key={o.id} pressed={o.id === value} count={o.count} onClick={() => onChange(o.id)}>
          {o.label}
        </Chip>
      ))}
    </div>
  )
}

export interface SegOption {
  id: string
  label: ReactNode
  disabled?: boolean
}

/** A segmented choice: one option on at a time. */
export function Seg({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  options: SegOption[]
  value: string
  onChange: (id: string) => void
  className?: string
}) {
  return (
    <div className={cx("seg", className)} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} disabled={o.disabled} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
