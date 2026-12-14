import type { ReactNode } from "react"
import { Icon, type IconName } from "./Icon"

/**
 * The heading on a block (Tendencias, A quién seguir, Vitrina). Small caps in the
 * display face, the way the design sets a block title, with the accent glyph first.
 */
export interface SectionTitleProps {
  icon: IconName
  title: string
  action?: ReactNode
}

export function SectionTitle({ icon, title, action }: SectionTitleProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-rk-display text-[0.8125rem] font-extrabold uppercase leading-none tracking-[.07em] text-rk-fg-muted">
        <Icon name={icon} size={15} className="flex-none text-rk-accent-ink" />
        {title}
      </h2>
      {action}
    </div>
  )
}
