"use client"

import { useEffect, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { usePuja } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Subasta } from "../../_types"
import { townName, timeLeft } from "../../_utils/format"
import { QUICK_STEPS, auctionRef, bidIssue, endsAtMs, minimumBid, parseAmount, priceOf, raised, takesBids } from "../../_utils/subastas"
import { Button, Dialog, InfoField, MoneyField } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"

/**
 * Place a bid. It opens with the two facts a bidder needs before typing: the balance in Starbank and
 * when the auction closes. No money moves now (the server holds nothing); the leader is charged once
 * at the close, if their balance still covers it. The field says the exact reason a bid cannot go
 * (minimum, missing balance); the server re-checks all of it and its sentence shows if it refuses.
 * The amount sent is the one typed; the web never computes a charge.
 */
export function BidDialog({ subasta, onClose, onDone }: { subasta: Subasta; onClose: () => void; onDone: (amount: number) => void }) {
  const t = useTranslations("boletin.sede.subastas.dialog")
  const format = useFormatter()
  const lockText = useLockText()
  const { offline } = useShell()
  const { me, uuid, balance, refetch } = useGobMe()
  const puja = usePuja()
  const minimum = minimumBid(subasta)
  const [raw, setRaw] = useState(String(minimum))
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`

  // The balance can be a few minutes old: ask again so the figure beside the field is today's.
  useEffect(() => {
    void refetch()
  }, [])

  const loaded = me !== undefined
  const lock = citizenLock(me, { offline, money: true })
  const open = takesBids(subasta, Date.now())
  const issue = loaded ? bidIssue(raw, minimum, balance) : null
  const amount = parseAmount(raw)
  const issueText = !issue
    ? null
    : issue.kind === "empty"
      ? t("issue.empty")
      : issue.kind === "notNumber"
        ? t("issue.notNumber")
        : issue.kind === "belowMinimum"
          ? t("issue.belowMinimum", { amount: money(issue.minimum) })
          : t("issue.overBalance", { amount: money(issue.missing) })
  const closes = format.dateTime(new Date(endsAtMs(subasta)), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

  const submit = async () => {
    setError(null)
    if (lock.off || !uuid || issue || amount === null) return
    try {
      await puja.mutateAsync({ id: subasta.id, uuid, amount })
      onDone(amount)
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: auctionRef(subasta.id) })}
      title={t("title", { number: subasta.number, town: townName(subasta.town) })}
      intro={t("intro")}
      okLabel={amount !== null && !issue ? t("ok", { amount: money(amount) }) : t("okEmpty")}
      okTone="civ"
      okDisabled={!loaded || lock.off || !open || issue !== null}
      okNote={lock.off ? lockText(lock) : null}
      busy={puja.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("closes")}>{t("closesValue", { date: closes, time: timeLeft(subasta.endsAt, "0 min") })}</InfoField>
      <InfoField label={t("balance")}>{loaded && uuid ? money(balance) : "—"}</InfoField>
      <InfoField label={subasta.bidder ? t("current") : t("start")}>{money(priceOf(subasta))}</InfoField>
      <MoneyField label={t("field")} value={raw} onChange={setRaw} hint={t("minimum", { amount: money(minimum) })} error={issueText} />
      <div className="fld">
        <span className="lbl">{t("quick")}</span>
        <div className="hstack">
          {QUICK_STEPS.map((step) => (
            <Button key={step} size="sm" onClick={() => setRaw(String(raised(raw, minimum, step)))}>
              {`+${format.number(step)}`}
            </Button>
          ))}
        </div>
      </div>
    </Dialog>
  )
}
