"use client"

import { useId, type ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Button } from "./controls"
import { Head } from "./Head"
import { Icon } from "./Icon"

/** The label + control + hint + error frame. The error sits right under the control, never in a toast. */
function Frame({
  label,
  htmlFor,
  hint,
  hintId,
  error,
  errorId,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: ReactNode
  hintId?: string
  error?: string | null
  errorId?: string
  children: ReactNode
}) {
  return (
    <div className="fld">
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="lbl">{label}</span>}
      {children}
      {hint && (
        <span id={hintId} className="hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="err" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

interface BaseProps {
  label: string
  error?: string | null
  hint?: ReactNode
  disabled?: boolean
}

function describe(...ids: Array<string | false | undefined>) {
  return ids.filter(Boolean).join(" ") || undefined
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  disabled,
  maxLength,
}: BaseProps & { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  const id = useId()
  return (
    <Frame label={label} htmlFor={id} hint={hint} hintId={`${id}-h`} error={error} errorId={`${id}-e`}>
      <input
        id={id}
        className="inp"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(!!hint && `${id}-h`, !!error && `${id}-e`)}
        onChange={(e) => onChange(e.target.value)}
      />
    </Frame>
  )
}

/**
 * An amount in ₽. With `balance` it also prints the player's balance and what is left after paying
 * `value`, so nobody confirms a charge blind.
 */
export function MoneyField({
  label,
  value,
  onChange,
  placeholder,
  balance,
  error,
  hint,
  disabled,
}: BaseProps & { value: string; onChange: (v: string) => void; placeholder?: string; balance?: number | null }) {
  const id = useId()
  const t = useTranslations("boletin.fields")
  const format = useFormatter()
  const fmt = (n: number) => `${format.number(n)} ₽`
  const amount = Number(value.replace(/\s/g, ""))
  const entered = value.trim() !== "" && Number.isFinite(amount)
  const summary =
    balance != null ? (
      <>
        {t("balance", { amount: fmt(balance) })}
        {entered && <> · {t("after", { amount: fmt(balance - amount) })}</>}
      </>
    ) : (
      hint
    )
  return (
    <Frame label={label} htmlFor={id} hint={summary} hintId={`${id}-h`} error={error} errorId={`${id}-e`}>
      <div className="hstack">
        <input
          id={id}
          className="inp mono"
          inputMode="numeric"
          style={{ maxWidth: 180 }}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe(!!summary && `${id}-h`, !!error && `${id}-e`)}
          onChange={(e) => onChange(e.target.value)}
        />
        <span className="gb-b" aria-hidden="true">
          ₽
        </span>
      </div>
    </Frame>
  )
}

export function AreaField({
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  disabled,
  maxLength,
}: BaseProps & { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  const id = useId()
  return (
    <Frame label={label} htmlFor={id} hint={hint} hintId={`${id}-h`} error={error} errorId={`${id}-e`}>
      <textarea
        id={id}
        className="ta"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(!!hint && `${id}-h`, !!error && `${id}-e`)}
        onChange={(e) => onChange(e.target.value)}
      />
    </Frame>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  error,
  hint,
  disabled,
}: BaseProps & { value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }> }) {
  const id = useId()
  return (
    <Frame label={label} htmlFor={id} hint={hint} hintId={`${id}-h`} error={error} errorId={`${id}-e`}>
      <select
        id={id}
        className="sel"
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(!!hint && `${id}-h`, !!error && `${id}-e`)}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Frame>
  )
}

/** A segmented choice inside a form (one option on). */
export function SegField({
  label,
  value,
  onChange,
  options,
  error,
  hint,
}: BaseProps & { value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }> }) {
  const id = useId()
  return (
    <Frame label={label} hint={hint} hintId={`${id}-h`} error={error} errorId={`${id}-e`}>
      <div className="seg" role="group" aria-label={label} aria-describedby={describe(!!hint && `${id}-h`, !!error && `${id}-e`)}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </Frame>
  )
}

export interface PersonResult {
  name: string
  note?: string
  /** Found, but not to be chosen: `note` says why. */
  locked?: boolean
}

/**
 * Pick someone from the census. The parent owns the search: pass the typed `query`, the `results` it
 * found and what is `selected`. Shows «Nadie en el registro» when a search finds nothing.
 */
export function PersonField({
  label,
  selected,
  query,
  onQueryChange,
  results,
  onPick,
  onClear,
  placeholder,
  error,
  hint,
}: BaseProps & {
  selected: string | null
  query: string
  onQueryChange: (q: string) => void
  results: PersonResult[]
  onPick: (name: string) => void
  onClear: () => void
  placeholder?: string
}) {
  const id = useId()
  const t = useTranslations("boletin.dialogs")
  return (
    <Frame label={label} htmlFor={selected ? undefined : id} hint={hint} hintId={`${id}-h`} error={error} errorId={`${id}-e`}>
      {selected ? (
        <div className="hstack">
          <Head name={selected} size={32} />
          <span className="gb-b gb-grow">{selected}</span>
          <Button size="sm" onClick={onClear}>
            {t("change")}
          </Button>
        </div>
      ) : (
        <>
          <input
            id={id}
            className="inp"
            value={query}
            placeholder={placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={describe(!!hint && `${id}-h`, !!error && `${id}-e`)}
            autoComplete="off"
            onChange={(e) => onQueryChange(e.target.value)}
          />
          {results.length > 0 && (
            <div>
              {results.map((r) => (
                <button key={r.name} type="button" className="res disabled:cursor-not-allowed disabled:text-[var(--m)]" disabled={r.locked} onClick={() => onPick(r.name)}>
                  <Head name={r.name} size={24} />
                  <span className="gb-b gb-grow">{r.name}</span>
                  {r.note && <span className="mut">{r.note}</span>}
                </button>
              ))}
            </div>
          )}
          {results.length === 0 && query.trim() !== "" && <span className="hint">{t("personNone")}</span>}
        </>
      )}
    </Frame>
  )
}

export interface CheckOption {
  value: string
  label: string
  note?: string
  disabled?: boolean
}

/** Several independent choices. */
export function ChecksField({
  label,
  value,
  onChange,
  options,
  error,
  hint,
}: BaseProps & { value: string[]; onChange: (v: string[]) => void; options: CheckOption[] }) {
  const id = useId()
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  return (
    <Frame label={label} hint={hint} hintId={`${id}-h`} error={error} errorId={`${id}-e`}>
      <div role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="chk"
            aria-pressed={value.includes(o.value)}
            disabled={o.disabled}
            onClick={() => toggle(o.value)}
          >
            <span className="bx">
              <Icon name="check" />
            </span>
            <span>
              <span className="gb-b">{o.label}</span>
              {o.note && (
                <>
                  <br />
                  <span className="hint">{o.note}</span>
                </>
              )}
            </span>
          </button>
        ))}
      </div>
    </Frame>
  )
}

/** A whole-number stepper, e.g. a score or a number of days. */
export function ScoreField({
  label,
  value,
  onChange,
  min = 0,
  max = 10,
  error,
}: BaseProps & { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const t = useTranslations("boletin.dialogs")
  const id = useId()
  return (
    <Frame label={label} error={error} errorId={`${id}-e`}>
      <div className="hstack" role="group" aria-label={label}>
        <span className="gb-grow" />
        <Button size="sm" aria-label={t("less")} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          −
        </Button>
        <span className={"serif gb-b num"} style={{ fontSize: 22, width: 34, textAlign: "center" }} aria-live="polite">
          {value}
        </span>
        <Button size="sm" aria-label={t("more")} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          +
        </Button>
      </div>
    </Frame>
  )
}

/** A read-only line in a form: a label and a value, e.g. «Importe  240 ₽». */
export function InfoField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="line" style={{ gridTemplateColumns: "minmax(0, 1fr) auto", padding: "8px 0" }}>
      <span className="lbl">{label}</span>
      <span className="gb-b num">{children}</span>
    </div>
  )
}
