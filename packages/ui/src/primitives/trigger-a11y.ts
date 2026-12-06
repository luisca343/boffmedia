import * as React from "react"
import { cn } from "../cn"

/** A trigger that is a bare DOM element other than button / a (a span, a div).
 *  Native buttons and links, and component triggers, bring their own semantics. */
export function isBareTrigger(child: React.ReactElement<Record<string, any>>): boolean {
  return typeof child.type === "string" && child.type !== "button" && child.type !== "a"
}

/** Keyboard access for a bare trigger: it becomes a focusable role=button with
 *  the focus ring. The child keeps its own role, tabIndex and classes when set. */
export function bareTriggerProps(child?: React.ReactElement<Record<string, any>>): Record<string, unknown> {
  if (!child || !isBareTrigger(child)) return {}
  return {
    role: child.props.role ?? "button",
    tabIndex: child.props.tabIndex ?? 0,
    className: cn("focus-ring", child.props.className),
  }
}
