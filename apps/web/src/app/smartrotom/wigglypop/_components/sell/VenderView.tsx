"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useWpUuid } from "../../_hooks/queries"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { Button, Icon } from "../ui"
import { SellItem } from "./SellItem"
import { SellMon } from "./SellMon"

type Kind = "mon" | "item"
type Step = "pick" | "form"

/**
 * Vender: what you pick on the left, the listing you are building on the right. At a narrow
 * pane the two become two steps (Elegir, Publicar), switched by `wp-step-*` on the root: the
 * stylesheet hides the other column and shows «Continuar» (`wp-vd-next`).
 */
export function VenderView() {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const [kind, setKind] = useState<Kind>("mon")
  const [step, setStep] = useState<Step>("pick")

  if (!uuid) {
    return (
      <div className="wp-scr">
        <div className="wp-empty">
          <span className="wp-ring">
            <Icon name="lock" size={30} />
          </span>
          <h3>{t("vender.signInTitle")}</h3>
          <p>{t("vender.signInBody")}</p>
          <div className="wp-row wp-wrap" style={{ justifyContent: "center" }}>
            <Button variant="accent" onClick={ask}>
              {t("login.signIn")}
            </Button>
            <Button variant="neutral" onClick={() => router.push(MARKET_PATH)}>
              {t("detail.backToMarket")}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const switchKind = (next: Kind) => {
    setKind(next)
    setStep("pick")
  }

  const head = (
    <div className="wp-pagehead">
      <h1 className="wp-grow">{t("vender.title")}</h1>
      <div className="wp-seg" role="group" aria-label={t("vender.kindAria")}>
        <button type="button" className={cn(kind === "mon" && "wp-on")} aria-pressed={kind === "mon"} onClick={() => switchKind("mon")}>
          {t("vender.kindMon")}
        </button>
        <button type="button" className={cn(kind === "item" && "wp-on")} aria-pressed={kind === "item"} onClick={() => switchKind("item")}>
          {t("vender.kindItem")}
        </button>
      </div>
    </div>
  )

  return (
    <div className={cn("wp-vd", step === "form" ? "wp-step-form" : "wp-step-pick")}>
      {kind === "mon" ? (
        <SellMon step={step} onStep={setStep} head={head} onPickItems={() => switchKind("item")} />
      ) : (
        <SellItem step={step} onStep={setStep} head={head} />
      )}
    </div>
  )
}
