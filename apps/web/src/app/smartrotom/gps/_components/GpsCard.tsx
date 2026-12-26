import * as React from "react"
import { GpButton } from "./ui"

/** One message over the bare map: the game is not ready, the network is down or the mod is too old. */
export function GpsCard({ title, body, action, onAction }: { title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <section className="gp-card" role={action ? "alert" : "status"}>
      <h2>{title}</h2>
      {body ? <p>{body}</p> : null}
      {action ? <GpButton onClick={onAction}>{action}</GpButton> : null}
    </section>
  )
}
