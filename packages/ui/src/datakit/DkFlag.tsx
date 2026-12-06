"use client"

import { useNsT } from "../i18n"
import { cn } from "../cn"
import { Icon } from "../primitives"

// Country flag emoji with an accessible name. Mirrors `.dk-flag`.
export function DkFlag({ flag, code, name, size = 15 }: { flag?: string; code?: string; name?: string; size?: number }) {
  return (
    <span className="leading-none" title={name || code} style={{ fontSize: size }} aria-label={name || code}>
      {flag || "🏳️"}
    </span>
  )
}

// «Follow» star toggle (the host persists it; this is just the control).
// Mirrors `.dk-pin`.
export function DkPin({ checked, onClick, size = 14 }: { checked?: boolean; onClick?: () => void; size?: number }) {
  const t = useNsT("common.dkExtras")
  return (
    <button
      type="button"
      aria-pressed={!!checked}
      aria-label={checked ? t("unfollow") : t("follow")}
      title={checked ? t("following") : t("follow")}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
      className={cn(
        "inline-grid size-control-sm cursor-pointer place-items-center border-0 bg-transparent transition-[color,transform] duration-fast ease-std hover:scale-[1.12] hover:text-warn focus-ring",
        checked ? "text-warn [&_svg]:fill-warn" : "text-txt-dim",
      )}
    >
      <Icon name="star" size={size} />
    </button>
  )
}
