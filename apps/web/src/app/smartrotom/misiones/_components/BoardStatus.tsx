"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useBoard } from "../_hooks/useBoard"
import { BoardSign } from "./BoardSign"

/** What a memo or slip offers next: a link, or a button when it acts in place. */
export interface BoardAction {
  label: string
  href?: string
  onClick?: () => void
}

function ActionControl({ action, className }: { action: BoardAction; className: string }) {
  if (action.href) {
    return (
      <Link href={action.href} className={className}>
        {action.label}
      </Link>
    )
  }
  return (
    <button type="button" onClick={action.onClick} className={className}>
      {action.label}
    </button>
  )
}

/** A typed memo pinned to the board: says what is (not) there, optionally where to go. */
export function BoardMemo({
  children,
  action,
  role,
  className,
}: {
  children: ReactNode
  action?: BoardAction
  role?: "status" | "alert"
  className?: string
}) {
  return (
    <div role={role} className={cn("ms-pp ms-papel-viejo ms-rB max-w-[34rem]", className)}>
      <div className="ms-pp-b gap-3">
        <span aria-hidden="true" className="ms-clavo ms-pin-rojo ms-pin-c" />
        <p className="ms-typed">{children}</p>
        {action ? <ActionControl action={action} className="ms-btn ms-btn-ink self-start" /> : null}
      </div>
    </div>
  )
}

/** A typed slip stuck on the board: «Lectura antigua», «No está en el tablón». */
export function BoardSlip({
  children,
  action,
  role = "status",
  className,
}: {
  children: ReactNode
  action?: BoardAction
  role?: "status" | "alert"
  className?: string
}) {
  return (
    <div role={role} className={cn("flex flex-wrap items-center gap-3", className)}>
      <p className="ms-tira">{children}</p>
      {action ? <ActionControl action={action} className="ms-btn ms-btn-ink" /> : null}
    </div>
  )
}

/** Three paper silhouettes fall into place once, and a memo says what is happening. */
export function BoardLoading({ children }: { children?: string }) {
  const t = useTranslations("misiones.states")
  return (
    <div className="flex flex-1 flex-col gap-5 py-6">
      <BoardMemo role="status" className="self-start">
        {children || t("loading")}
      </BoardMemo>
      <div aria-hidden="true" className="ms-cae grid max-w-3xl grid-cols-3 gap-4">
        {["ms-rA", "ms-rB", "ms-rC"].map((tilt) => (
          <div key={tilt} className={cn("ms-pp ms-papel-viejo h-40", tilt)}>
            <div className="ms-pp-b gap-3">
              <span className="ms-clavo ms-pin-oro ms-pin-c" />
              <span className="h-2.5 w-2/5 bg-ms-tinta/20" />
              <span className="h-4 w-4/5 bg-ms-tinta/25" />
              <span className="h-2.5 w-3/5 bg-ms-tinta/20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * The website's read-only memo (A7): when the quests were read, and that the game
 * keeps the progress. Pinned only outside the game, where there is no live position.
 */
export function BoardReadOnly() {
  const t = useTranslations("misiones.states")
  const format = useFormatter()
  const { source, readAt } = useBoard()
  if (source !== "api" || !readAt) return null
  return (
    <BoardMemo role="status" className="self-start">
      {t("readOnly", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
    </BoardMemo>
  )
}

/**
 * The board when there is nothing to read. A signed-out visitor gets a sign-in
 * memo; an account without a Minecraft player gets text only (D33: no link until
 * a linking route exists); otherwise the quest system is unreachable and a torn
 * notice offers «Volver a leer». `title` keeps the page's own sign above the
 * notice, so the page still says where the reader is.
 */
export function BoardError({ message, title }: { message: string; title?: string }) {
  const t = useTranslations("misiones.states")
  const { refetch, source } = useBoard()
  const pathname = usePathname()

  const framed = (notice: ReactNode) => (
    <div className="flex min-h-full flex-col gap-5">
      {title ? <BoardSign title={title} /> : null}
      <div className="flex flex-1 items-start py-5">{notice}</div>
    </div>
  )

  if (source === "signedOut") {
    return framed(
      <BoardMemo
        role="status"
        action={{ label: t("signIn"), href: `/entrar?redirect=${encodeURIComponent(pathname || "/smartrotom/misiones")}` }}
      >
        {message}
      </BoardMemo>,
    )
  }

  if (source === "unlinked") {
    return framed(<BoardMemo role="status">{message}</BoardMemo>)
  }

  return framed(
    <div role="alert" className="ms-pp ms-papel-viejo ms-rA max-w-[34rem]">
      <div className="ms-pp-b gap-2" style={{ clipPath: "polygon(0 0, 100% 0, 100% 92%, 88% 97%, 74% 91%, 58% 98%, 41% 92%, 25% 97%, 10% 91%, 0 96%)" }}>
        <span aria-hidden="true" className="ms-clavo ms-pin-rojo ms-pin-i" />
        <span aria-hidden="true" className="ms-clavo ms-pin-rojo ms-pin-d" />
        <h2 className="font-ms-sign text-xl font-semibold">{t("errorTitle")}</h2>
        <p className="ms-typed">{t(source === "game" ? "errorBody" : "errorBodyWeb")}</p>
        <p className="ms-typed text-ms-tinta-rotulo">{message}</p>
        <button type="button" onClick={() => refetch()} className="ms-btn ms-btn-ink mb-3 self-start">
          {t("retry")}
        </button>
      </div>
    </div>,
  )
}
