import * as React from "react"
import { GjIcon } from "./icons"

/** The top of a second-level panel: the way back to the sheet, what this is, and whose. */
export function GjPanelTop({ title, vehicle, back, onBack }: { title: string; vehicle: string; back: string; onBack: () => void }) {
  return (
    <div className="gj-panel-top">
      <button type="button" aria-label={back} onClick={onBack}>
        <GjIcon name="back" />
      </button>
      <div>
        <h2>{title}</h2>
        <p>{vehicle}</p>
      </div>
    </div>
  )
}
