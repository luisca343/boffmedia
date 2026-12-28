"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useOficios, useOficiosRetry, useSetOficio } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Oficio, OficioHolder } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { townName } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { Dialog, LoadError, PersonField, Skeleton } from "../boletin"
import { useCensusSearch } from "../sede/ReportDialog"
import { useLockText, useShell } from "../shell/ShellContext"
import { OficiosBoard } from "./OficiosBoard"

/**
 * Población › Oficios: the Alcalde and the administration give and take trades; the other officers read. The list
 * here decides and the game server follows, at once if it answers and by itself later if it does not.
 */
export function OficiosTab() {
  const t = useTranslations("boletin.despacho.poblacion.oficios")
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const oficios = useOficios()
  const retry = useOficiosRetry()

  if (oficios.isLoading) return <Skeleton />
  if (!oficios.data) return <LoadError onRetry={() => void oficios.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const lock = gate(me, "nombrar", { offline: shell.offline, money: true })

  const sendAgain = async () => {
    try {
      const list = await retry.mutateAsync(undefined)
      shell.flash(list.some((o) => o.pending > 0) ? t("retryFailed") : t("retryDone"))
    } catch (e) {
      shell.flash(userMessageFrom(e, t("retryFailed")))
    }
  }

  return (
    <OficiosBoard
      oficios={oficios.data.filter((o) => t.has(`trades.${o.id}.name`))}
      now={oficios.dataUpdatedAt}
      locked={lock.off}
      why={lock.reason === "rank" ? t("locked") : lockText(lock)}
      retrying={retry.isPending}
      onGive={(oficio) => shell.openDialog((close) => <GiveDialog oficio={oficio} onClose={close} />)}
      onTake={(oficio, holder) => shell.openDialog((close) => <TakeDialog oficio={oficio} holder={holder} onClose={close} />)}
      onRetry={() => void sendAgain()}
    />
  )
}

/** «Dar el oficio»: anyone in the census, playing or not. Who already has it is shown, but cannot be chosen. */
function GiveDialog({ oficio, onClose }: { oficio: Oficio; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dialogs.giveTrade")
  const trade = useTranslations("boletin.despacho.poblacion.oficios.trades")(`${oficio.id}.name`)
  const shell = useShell()
  const set = useSetOficio()
  const [query, setQuery] = useState("")
  const [person, setPerson] = useState<{ uuid: string; name: string } | null>(null)
  const [personError, setPersonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const results = useCensusSearch(query).data?.items ?? []
  const held = new Set(oficio.holders.map((h) => h.uuid))

  const submit = async () => {
    setError(null)
    if (!person) {
      setPersonError(t("personRequired"))
      return
    }
    try {
      const list = await set.mutateAsync({ id: oficio.id, uuid: person.uuid, give: true })
      const applied = list.find((o) => o.id === oficio.id)?.holders.find((h) => h.uuid === person.uuid)?.applied
      shell.flash(t(applied ? "flash" : "flashWaiting", { name: person.name, trade }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker")}
      title={t("title", { trade })}
      intro={t("intro")}
      okLabel={person ? t("okTo", { name: person.name }) : t("ok")}
      busy={set.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <PersonField
        label={t("person")}
        selected={person?.name ?? null}
        query={query}
        onQueryChange={setQuery}
        results={results.map((c) => (held.has(c.uuid) ? { name: c.username, note: t("already"), locked: true } : { name: c.username, note: c.towns[0] ? townName(c.towns[0]) : undefined }))}
        onPick={(name) => {
          const hit = results.find((c) => c.username === name)
          if (!hit) return
          setPersonError(null)
          setPerson({ uuid: hit.uuid, name: hit.username })
        }}
        onClear={() => setPerson(null)}
        placeholder={t("personPlaceholder")}
        error={personError}
      />
    </Dialog>
  )
}

/** «Quitar el oficio»: says what the person loses before it happens. */
function TakeDialog({ oficio, holder, onClose }: { oficio: Oficio; holder: OficioHolder; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dialogs.takeTrade")
  const to = useTranslations("boletin.despacho.poblacion.oficios")
  const trade = to(`trades.${oficio.id}.name`)
  const name = holder.username ?? to("noName")
  const shell = useShell()
  const set = useSetOficio()
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    try {
      const list = await set.mutateAsync({ id: oficio.id, uuid: holder.uuid, give: false })
      const waiting = (list.find((o) => o.id === oficio.id)?.pending ?? 0) > 0
      shell.flash(t(waiting ? "flashWaiting" : "flash", { name, trade }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={trade} title={t("title", { name })} intro={to(`trades.${oficio.id}.losing`)} okLabel={t("ok")} okTone="dan" busy={set.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      {null}
    </Dialog>
  )
}
