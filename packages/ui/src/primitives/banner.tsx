import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { Icon, type IconName } from "./icon"
import { LeadBar } from "./marks"
import { TONE_STYLE, toneIcon, type Tone } from "./tone"

export interface BannerProps {
  tone?: Tone
  title?: React.ReactNode
  children?: React.ReactNode
  icon?: IconName
  onClose?: () => void
  actions?: React.ReactNode
  className?: string
}

/** Alerts board, option B "Barra": neutral panel, a 4px tone bar on the leading
 *  edge, the icon carries the tone colour. Only `bad` interrupts (role alert). */
export function Banner({ tone = "info", title, children, icon, onClose, actions, className }: BannerProps) {
  const t = useT()
  return (
    <div
      role={tone === "bad" ? "alert" : "status"}
      className={cn(
        "relative flex items-start gap-3 py-3 pr-[0.875rem] pl-[1.125rem]",
        "cut-frame cut-frame-corner corner-12 [--cut-line:var(--line-2)] [--cut-fill:var(--panel-2)]",
        className,
      )}
    >
      <LeadBar tone={tone} />
      <span className={cn("flex-none grid place-items-center mt-px", TONE_STYLE[tone].fg)}>
        <Icon name={icon || toneIcon[tone]} size={16} />
      </span>
      <div className="flex-1 min-w-0 flex flex-col gap-[2px] font-body">
        {title && <b className="font-body text-15 font-semibold leading-[1.3] text-txt">{title}</b>}
        {children && <span className="text-14 leading-[1.45] text-txt-soft">{children}</span>}
      </div>
      {actions}
      {onClose && (
        <button
          type="button"
          aria-label={t("dismiss")}
          onClick={onClose}
          className="flex-none size-6 grid place-items-center text-txt-muted cursor-pointer hover:text-txt focus-ring"
        >
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  )
}
