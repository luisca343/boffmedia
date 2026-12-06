"use client"

import { useTranslations } from "next-intl"
import { Icon, type IconName } from "./Icon"

type FieldSize = "sm" | "md" | "lg"

// Focus is drawn by the `.gt-app :focus-visible` scope rule; the border turning accent is an extra.
const BASE =
  "w-full rounded-gt-sm border border-gt-line-strong bg-gt-paper-0 px-3 font-medium text-gt-ink-900 placeholder:text-gt-ink-400 focus:border-gt-accent disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-gt-danger"

// Fixed heights on the 4px grid: 32 / 40 / 48.
const HEIGHT: Record<FieldSize, string> = {
  sm: "h-8 text-xs",
  md: "h-10 text-[0.8125rem]",
  lg: "h-12 text-[0.90625rem]",
}

// A textarea grows, so its size is a minimum height with padding.
const MIN_HEIGHT: Record<FieldSize, string> = {
  sm: "min-h-8 py-1.5 text-xs",
  md: "min-h-10 py-[0.5625rem] text-[0.8125rem]",
  lg: "min-h-12 py-3 text-[0.90625rem]",
}

const LABEL =
  "mb-1.5 block font-gt-mono text-[0.6875rem] font-bold uppercase tracking-[.1em] text-gt-ink-500"

type Control = {
  size?: FieldSize
  disabled?: boolean
  /** Marks the control invalid: aria-invalid plus a danger border. */
  invalid?: boolean
}

export function Field({
  value,
  onChange,
  placeholder,
  type = "text",
  icon,
  mono = false,
  className = "",
  label,
  id,
  size = "md",
  disabled,
  invalid,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: "text" | "number" | "date" | "datetime-local"
  icon?: IconName
  mono?: boolean
  className?: string
  label?: string
  id?: string
} & Control) {
  const input = (
    <div className="relative w-full">
      {icon && (
        <Icon
          name={icon}
          size={15}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gt-ink-500"
        />
      )}
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={`${BASE} ${HEIGHT[size]} ${icon ? "pl-[2.0625rem]" : ""} ${mono ? "font-gt-mono" : "font-gt"} ${className}`}
      />
    </div>
  )
  return label ? (
    <label className="block">
      <span className={LABEL}>{label}</span>
      {input}
    </label>
  ) : (
    input
  )
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  label,
  className = "",
  id,
  size = "md",
  disabled,
  invalid,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  label?: string
  className?: string
  id?: string
} & Control) {
  const el = (
    <textarea
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      aria-label={label ?? placeholder}
      aria-invalid={invalid || undefined}
      disabled={disabled}
      className={`${BASE} ${MIN_HEIGHT[size]} resize-none font-gt leading-normal ${className}`}
    />
  )
  return label ? (
    <label className="block">
      <span className={LABEL}>{label}</span>
      {el}
    </label>
  ) : (
    el
  )
}

export function Select({
  value,
  onChange,
  options,
  label,
  className = "",
  size = "md",
  disabled,
  invalid,
  "aria-label": ariaLabel,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  label?: string
  /** Name for a select with no visible label (ignored when `label` is set). */
  "aria-label"?: string
  className?: string
} & Control) {
  const el = (
    <div className="relative w-full">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label ?? ariaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={`${BASE} ${HEIGHT[size]} cursor-pointer appearance-none pr-8 font-gt ${className}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon
        name="chevronDown"
        size={15}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gt-ink-500"
      />
    </div>
  )
  return label ? (
    <label className="block">
      <span className={LABEL}>{label}</span>
      {el}
    </label>
  ) : (
    el
  )
}

// The filter row above every register: a search box plus any number of selects.
export function SearchBar({
  value,
  onChange,
  placeholder,
  size = "md",
  disabled,
  invalid,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
} & Control) {
  const t = useTranslations("gobierno")
  return (
    <Field
      value={value}
      onChange={onChange}
      placeholder={placeholder ?? t("common.search")}
      icon="search"
      size={size}
      disabled={disabled}
      invalid={invalid}
    />
  )
}
