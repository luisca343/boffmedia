"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { BewearMark } from "./ui/BewearMark"
import { PbIcon, type PbIconName } from "./ui/PbIcon"

/** Card-shaped placeholders while the shop loads. One live region, announced once. */
export function SkeletonGrid({ count = 8 }: { count?: number }) {
  const t = useTranslations("pullbewear.states")
  return (
    <div className="pb-grid" role="status" aria-busy="true" aria-label={t("loading")}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="pb-skc" aria-hidden="true">
          <i className="pb-sk" style={{ aspectRatio: "1 / 1" }} />
          <i className="pb-sk" style={{ height: 10, width: "50%", margin: "12px 10px 6px" }} />
          <i className="pb-sk" style={{ height: 16, width: "80%", margin: "0 10px 12px" }} />
          <i className="pb-sk" style={{ height: 26, width: 72, margin: "0 10px" }} />
        </div>
      ))}
    </div>
  )
}

/** The Bewear mark, a line of explanation and (optionally) the one action that helps. */
export function EmptyState({
  title,
  text,
  children,
  alert,
}: {
  title: string
  text?: string
  children?: ReactNode
  alert?: boolean
}) {
  return (
    <div className="pb-empty" role={alert ? "alert" : undefined}>
      <BewearMark />
      <h2>{title}</h2>
      {text ? <p>{text}</p> : null}
      {children ? <div className="pb-row" style={{ justifyContent: "center" }}>{children}</div> : null}
    </div>
  )
}

/** A strip across the top of the shell: offline, signed out, unlinked. `action` is a real control or nothing. */
export function Banner({
  icon,
  tone = "ink",
  role = "status",
  children,
  action,
}: {
  icon: PbIconName
  tone?: "ink" | "soft"
  role?: "status" | "alert"
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className={`pb-banner${tone === "soft" ? " soft" : ""}`} role={role}>
      <PbIcon name={icon} />
      <span>{children}</span>
      {action}
    </div>
  )
}
