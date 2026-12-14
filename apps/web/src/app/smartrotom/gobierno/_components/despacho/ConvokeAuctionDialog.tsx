"use client"

import { useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCreateSubasta, useParcelas } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { townName } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { CONVOKE_DAYS, convokable, convokedEnd, parseAmount } from "../../_utils/subastas"
import { Dialog, MoneyField, SegField, SelectField, TextField } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"

/**
 * Convoke an auction on a vacant or seized plot, from Despacho › Catastro (the Subastas tab or a plot's ficha). The
 * Inspector picks the plot, the starting bid and how long it runs (1, 3 or 7 days). Nothing is
 * charged: the plot becomes «En subasta» and citizens bid from Sede › Subastas. The server refuses
 * a plot that already has a live auction and says why; that sentence shows in the dialog.
 */
export function ConvokeAuctionDialog({
  onClose,
  onDone,
  regionId: initialRegionId,
}: {
  onClose: () => void
  onDone: (code: string, plot: string) => void
  /** Start on this plot (from its Catastro ficha) instead of the first one that can be auctioned. */
  regionId?: string
}) {
  const t = useTranslations("boletin.despacho.dialogs.convoke")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const plots = useParcelas({ pageSize: 500 })
  const create = useCreateSubasta()
  const lock = gate(me, "subasta", { offline: shell.offline, money: true })
  const options = convokable(plots.data?.items ?? [])
  const [regionId, setRegionId] = useState(initialRegionId ?? "")
  const [start, setStart] = useState("5000")
  const [days, setDays] = useState(String(CONVOKE_DAYS[0]))
  const [reason, setReason] = useState("")
  const [startError, setStartError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const plot = options.find((p) => p.regionId === regionId) ?? options[0]
  const closes = format.dateTime(new Date(convokedEnd(Date.now(), Number(days))), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

  const submit = async () => {
    setError(null)
    if (lock.off || !plot) return
    const amount = parseAmount(start)
    if (amount === null || amount < 1) {
      setStartError(t("startInvalid"))
      return
    }
    setStartError(null)
    try {
      const created = await create.mutateAsync({
        regionId: plot.regionId,
        town: plot.town,
        number: plot.number,
        startBid: amount,
        endsAt: new Date(convokedEnd(Date.now(), Number(days))).toISOString(),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      })
      onDone(created.code, `${townName(plot.town)} #${plot.number}`)
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker")}
      title={t("title")}
      intro={options.length > 0 || plots.isLoading ? t("intro") : t("noPlots")}
      okLabel={t("ok")}
      okDisabled={lock.off || !plot}
      okNote={lockText(lock)}
      busy={create.isPending}
      blockError={error ?? (plots.isError ? t("plotsFailed") : null)}
      onOk={() => void submit()}
      onClose={onClose}
    >
      {plot && (
        <>
          <SelectField
            label={t("plot")}
            value={plot.regionId}
            onChange={setRegionId}
            options={options.map((p) => ({ value: p.regionId, label: t("plotOption", { town: townName(p.town), number: p.number, status: t(p.status === "embargada" ? "embargada" : "vacante") }) }))}
          />
          <MoneyField label={t("start")} value={start} onChange={setStart} error={startError} />
          <SegField label={t("days")} value={days} onChange={setDays} hint={t("closes", { date: closes })} options={CONVOKE_DAYS.map((d) => ({ value: String(d), label: t("option", { days: d }) }))} />
          <TextField label={t("reason")} value={reason} onChange={setReason} maxLength={255} placeholder={t("reasonPlaceholder")} />
        </>
      )}
    </Dialog>
  )
}
