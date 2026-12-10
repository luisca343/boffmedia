"use client"
import type { ReactNode } from "react"
import { EyesMark, type EyesState } from "./DexBrand"

/**
 * The voice line: the eyes and one first-person sentence in «comillas», no frame. It exists on Inicio,
 * Registro and the Estado screens only. `children` is the sentence without the quotes; `action` sits
 * at the end of the line (a retry).
 */
export function VoiceLine({
  state = "normal",
  role,
  className = "",
  action,
  children,
}: {
  state?: EyesState
  role?: "status" | "alert"
  className?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <p role={role} className={`m-0 flex items-center gap-2 text-[14px] leading-[18px] text-pk-tx-1 pk-compact:text-[13px] ${className}`}>
      <EyesMark size="sm" state={state} />
      <span className="min-w-0 flex-1">«{children}»</span>
      {action}
    </p>
  )
}
