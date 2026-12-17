import * as React from "react"
import { GpChevronIcon, GpCarIcon } from "./icons"

/** «Mi garaje»: the way back to the phone, kept in the panel footer so the list stays the focus. */
export function GpGarageLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[44px] w-full items-center gap-3 rounded-[14px] px-2 text-left text-[1rem] font-bold text-gp-route hover:bg-gp-route/5"
    >
      <GpCarIcon className="h-5 w-5 shrink-0" />
      <span className="flex-1">{label}</span>
      <GpChevronIcon className="h-5 w-5 shrink-0" />
    </button>
  )
}
