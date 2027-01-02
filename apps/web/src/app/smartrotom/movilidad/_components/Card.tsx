import * as React from "react"
import { MbIcon, type MbIconName } from "./icons"

export type Fact = { id: string; label: string; value: string }
export type CardAction = { id: string; icon: MbIconName; title: string; hint: string; disabled?: boolean; onOpen: () => void }

/** The picture a card starts with. On a small screen it carries the way back to the list, which the card covers. */
export function CardTop({ back, onBack, children }: { back: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="mb-photo">
      <button type="button" className="mb-back" onClick={onBack}>
        <MbIcon name="back" />
        {back}
      </button>
      {children}
    </div>
  )
}

export function CardName({ make, name, children }: { make: string; name: string; children?: React.ReactNode }) {
  return (
    <div className="mb-name">
      <div>
        {make ? <p>{make}</p> : null}
        <h2>{name}</h2>
      </div>
      {children}
    </div>
  )
}

/** A fact the game did not send is left out, never shown as zero. */
export function Facts({ facts }: { facts: readonly (Fact | null)[] }) {
  const shown = facts.filter((f) => f !== null)
  return shown.length > 0 ? (
    <dl className="mb-facts">
      {shown.map((f) => (
        <div key={f.id}>
          <dt>{f.label}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  ) : null
}

/** What can be done, one level in. One that cannot be done now stays, with its reason. */
export function CardActions({ actions }: { actions: readonly CardAction[] }) {
  return actions.length > 0 ? (
    <ul className="mb-actions">
      {actions.map((a) => (
        <li key={a.id}>
          <button type="button" disabled={a.disabled} onClick={a.onOpen}>
            <MbIcon name={a.icon} />
            <span>
              <b>{a.title}</b>
              <small>{a.hint}</small>
            </span>
            <MbIcon name="next" />
          </button>
        </li>
      ))}
    </ul>
  ) : null
}

/** The top of a page inside a card: the way back, what this is and whose. */
export function CardHeading({ title, subject, back, onBack }: { title: string; subject: string; back: string; onBack: () => void }) {
  return (
    <header className="mb-heading">
      <button type="button" aria-label={back} onClick={onBack}>
        <MbIcon name="back" />
      </button>
      <div>
        <h2>{title}</h2>
        <p>{subject}</p>
      </div>
    </header>
  )
}

export function Line({ label, strong = false, children }: { label: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <p className="mb-line" data-strong={strong || undefined}>
      <span>{label}</span>
      <b>{children}</b>
    </p>
  )
}
