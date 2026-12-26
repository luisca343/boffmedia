"use client"

import { useCallback, useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useGobMe } from "../../_hooks/useGobMe"
import { useViariaDesk } from "../../_hooks/useViariaDesk"
import { useViariaSession } from "../../_hooks/useViariaSession"
import { signKey } from "../../_utils/viaria/board"
import { viariaTabOf, type ViariaTab } from "../../_utils/viaria/tabs"
import { useAdminLockText } from "../admin/adminApi"
import { Dialog } from "../boletin"
import { citizenLock, useShell } from "../shell/ShellContext"
import { INITIAL_STATE, type ViariaState } from "./viaria/state"
import { ViariaBoard } from "./viaria/ViariaBoard"

/**
 * Administración › Red viaria. It joins the desk to the page: the section lives in the address (`?tab=`, and `?id=`
 * for one sign), what is chosen in the session of the tab, and an unsaved sign is asked about before it is lost.
 */
export function RedViaria() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const shell = useShell()
  const lockText = useAdminLockText()
  const { me } = useGobMe()
  const signId = params.get("id")
  const tab = viariaTabOf(params.get("tab"), signId)
  const [state, setState] = useViariaSession<ViariaState>("red", INITIAL_STATE)
  const [dirty, setDirty] = useState(false)
  // The history is long and most visits never open it: it is asked for the first time somebody does, and then kept.
  const [ledger, setLedger] = useState(tab === "historial")
  useEffect(() => {
    if (tab === "historial") setLedger(true)
  }, [tab])
  const { desk, roads, registers, retry } = useViariaDesk({ ledger, locked: lockText(citizenLock(me, { offline: shell.offline, money: true })) })

  const patch = useCallback((next: Partial<ViariaState>) => setState((s) => ({ ...s, ...next })), [setState])
  // A shared link to one sign opens it, whatever was chosen before.
  useEffect(() => {
    if (signId) setState((s) => ({ ...s, senales: { filter: "all", key: signKey(signId), open: true } }))
  }, [signId, setState])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const guard = (proceed: () => void) => {
    if (!dirty) return proceed()
    shell.openDialog((close) => (
      <DiscardDialog
        onKeep={close}
        onDiscard={() => {
          setDirty(false)
          close()
          proceed()
        }}
      />
    ))
  }

  return (
    <ViariaBoard
      tab={tab}
      onTab={(next: ViariaTab) => router.push(`${pathname}?tab=${next}`, { scroll: false })}
      desk={desk}
      roads={roads}
      registers={registers}
      onRetry={retry}
      state={state}
      onState={patch}
      guard={guard}
      onDirty={setDirty}
      say={shell.flash}
      onDownload={downloadHistory}
    />
  )
}

function downloadHistory(json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }))
  const a = document.createElement("a")
  a.href = url
  a.download = "red-viaria-historial.json"
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function DiscardDialog({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const t = useTranslations("boletin.viaria.guard")
  return (
    <Dialog kicker={t("kicker")} title={t("title")} intro={t("body")} okLabel={t("discard")} okTone="dan" onOk={onDiscard} onClose={onKeep}>
      {null}
    </Dialog>
  )
}
