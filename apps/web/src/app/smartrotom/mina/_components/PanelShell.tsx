"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useMinaAccount } from "../_hooks/queries"
import { MINA_HOME } from "./MenuNav"

export type MinaPanelName = "historial" | "ranking" | "drops" | "reclamar"

interface PanelShellProps {
  panel: MinaPanelName
  /** The one summary line. It is the header's text: the menu word is not repeated beside it. */
  summary: string
  children: ReactNode
  /** Pinned under the scrolling body. */
  footer?: ReactNode
}

/**
 * The panel frame beside the menu (a full sheet on a phone). On a phone the header shows the
 * panel's name above the summary and «← Menú»; on larger screens only the summary and the close
 * button, because the menu word beside it already names the panel.
 */
export function PanelShell({ panel, summary, children, footer }: PanelShellProps) {
  const t = useTranslations("mina")
  const router = useRouter()
  const name = t(`panel.names.${panel}`)
  const close = () => router.push(MINA_HOME)

  return (
    <section className="mn-panel" aria-label={name}>
      <header className="mn-phead">
        <button type="button" className="mn-back" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 5l-7 7 7 7" />
          </svg>
          {t("panel.back")}
        </button>
        <div className="mn-ptitle">
          <span className="mn-pname" aria-hidden="true">
            {name}
          </span>
          <span className="mn-psum">{summary}</span>
        </div>
        <button type="button" className="mn-x" aria-label={t("panel.close")} onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
          <span className="mn-kbd" aria-hidden="true">
            {t("panel.esc")}
          </span>
        </button>
      </header>
      <div className="mn-pbody mn-scroll">{children}</div>
      {footer ? <div className="mn-pfoot">{footer}</div> : null}
    </section>
  )
}

/** Skeleton rows while a panel's data loads. */
export function PanelLoading() {
  const t = useTranslations("mina")
  return (
    <div className="mn-skrows" role="status" aria-label={t("panel.loadingAria")}>
      <span className="mn-sk" style={{ height: 64 }} />
      <span className="mn-sk" />
      <span className="mn-sk" />
      <span className="mn-sk" />
      <span className="mn-sk" />
    </div>
  )
}

const WARN = "M12 3 2 21h20zM12 10v5M12 18v.5"

/** The panel's request failed (or the browser is offline). «Reintentar» refetches that panel only. */
export function PanelError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("mina")
  const { offline } = useMinaAccount()
  const kind = offline ? "offline" : "failed"
  return (
    <div className="mn-block" role="alert">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={WARN} />
      </svg>
      <b>{t(`panel.error.${kind}.title`)}</b>
      <p>{t(`panel.error.${kind}.text`)}</p>
      <button type="button" className="mn-btn pri" onClick={onRetry}>
        {t("panel.retry")}
      </button>
    </div>
  )
}

/** Signed out or no linked player. No button: nothing in Mina can fix either. */
export function PanelGate({ kind }: { kind: "signedOut" | "unlinked" }) {
  const t = useTranslations("mina")
  return (
    <div className="mn-block">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 11h12v9H6zM8 11V7h8v4" />
      </svg>
      <b>{t(`panel.gate.${kind}.title`)}</b>
      <p>{t(`panel.gate.${kind}.text`)}</p>
    </div>
  )
}

interface PanelBlockProps {
  /** The `d` of a 24x24 stroke path. */
  icon: string
  title: string
  text: string
  /** A button under the text. */
  action?: ReactNode
  /** Announces itself (a done state). */
  status?: boolean
  /** Colours the icon green. */
  ok?: boolean
}

/** An empty or done state: icon, title, text, optional button. */
export function PanelBlock({ icon, title, text, action, status = false, ok = false }: PanelBlockProps) {
  return (
    <div className="mn-block" role={status ? "status" : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true" style={ok ? { color: "#86dc8b" } : undefined}>
        <path d={icon} />
      </svg>
      <b>{title}</b>
      <p>{text}</p>
      {action}
    </div>
  )
}
