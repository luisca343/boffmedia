import * as React from "react"
import { GjButton } from "./Button"

/**
 * The question before something that changes who has the vehicle or where it is. It takes the place of the panel's
 * actions, so nothing else can be pressed while it is open, and says exactly what is about to happen.
 */
export function GjAsk({ question, confirm, back, danger = false, busy = false, onConfirm, onBack }: { question: string; confirm: string; back: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onBack: () => void }) {
  return (
    <div role="alertdialog" aria-label={question} className="gj-foot">
      <p className="gj-question">{question}</p>
      <GjButton wide autoFocus tone={danger ? "danger" : "accent"} loading={busy} onClick={onConfirm}>
        {confirm}
      </GjButton>
      <GjButton wide tone="outline" onClick={onBack}>
        {back}
      </GjButton>
    </div>
  )
}
