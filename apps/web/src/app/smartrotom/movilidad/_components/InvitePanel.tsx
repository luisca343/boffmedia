"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { PLAYER_NAME } from "@/app/smartrotom/garaje/_utils/service"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import type { Market } from "../_hooks/useMarket"

/** Lends a bus or a tow truck for one job: whoever accepts can only drive it and bring it back. */
export function InvitePanel({ market }: { market: Market }) {
  const t = useTranslations("movil.service")
  const id = React.useId()
  const [name, setName] = React.useState("")
  return (
    <form
      className="mb-body"
      onSubmit={(e) => {
        e.preventDefault()
        market.send("marketInvite", { name })
      }}
    >
      <section className="mb-block">
        <p>{t("inviteBody")}</p>
        <label htmlFor={id}>{t("driver")}</label>
        <input id={id} className="gj-input" value={name} maxLength={16} autoComplete="off" spellCheck={false} disabled={market.busy} onChange={(e) => setName(e.target.value.trim())} />
        <GpButton type="submit" wide loading={market.busy} disabled={!PLAYER_NAME.test(name)}>
          {t("inviteSend")}
        </GpButton>
      </section>
    </form>
  )
}
