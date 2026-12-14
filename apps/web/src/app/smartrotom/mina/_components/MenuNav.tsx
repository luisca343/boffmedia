"use client"

import { useTranslations } from "next-intl"
import { usePathname, useRouter } from "next/navigation"
import { useMinaAccount, useMinaUnclaimed } from "../_hooks/queries"
import { useStartRound } from "../_hooks/useRound"
import { clock } from "../_utils/format"
import { EnergyCells } from "./EnergyCells"

export const MINA_HOME = "/smartrotom/mina"
const GAME_HOME = "/smartrotom"

export const PANEL_ROUTES = {
  history: "/smartrotom/mina/historial",
  ranking: "/smartrotom/mina/ranking",
  drops: "/smartrotom/mina/drops",
  claim: "/smartrotom/mina/reclamar",
} as const

type PanelWord = keyof typeof PANEL_ROUTES

const PANEL_WORDS: PanelWord[] = ["history", "ranking", "drops", "claim"]

/** Which panel the URL shows, or null on the bare menu. */
export function activePanel(pathname: string | null): PanelWord | null {
  if (!pathname) return null
  const path = pathname.replace(/\/+$/, "")
  return PANEL_WORDS.find((w) => path === PANEL_ROUTES[w]) ?? null
}

/** The menu: title, six words, the Jugar hint and the energy bar. */
export function MenuNav() {
  const t = useTranslations("mina")
  const router = useRouter()
  const pathname = usePathname()
  const account = useMinaAccount()
  const unclaimed = useMinaUnclaimed()
  const { blocked, remainingMs, start } = useStartRound()

  const open = activePanel(pathname)

  const hint = blocked === null ? t("menu.hint.play") : blocked === "noEnergy" ? t("menu.hint.noEnergy", { time: clock(remainingMs) }) : t(`menu.hint.${blocked}`)

  const pending = account.state === "ready" && unclaimed.data ? unclaimed.data.reduce((sum, u) => sum + (u.amount ?? 1), 0) : 0

  function togglePanel(word: PanelWord) {
    router.push(open === word ? MINA_HOME : PANEL_ROUTES[word])
  }

  return (
    <nav className="mn-menu" aria-label={t("menu.navLabel")}>
      <h1 className="mn-logo">{t("menu.title")}</h1>
      <ul className="mn-words">
        <li className="mn-li">
          <button type="button" className={blocked ? "mn-word off" : "mn-word"} aria-disabled={blocked !== null} onClick={() => start()}>
            {t("menu.words.play")}
          </button>
          <span className={blocked === null ? "mn-hint ok" : "mn-hint"}>{hint}</span>
        </li>
        {PANEL_WORDS.map((word) => (
          <li key={word} className="mn-li">
            <button type="button" className={open === word ? "mn-word on" : "mn-word"} aria-pressed={open === word} onClick={() => togglePanel(word)}>
              {t(`menu.words.${word}`)}
            </button>
            {word === "claim" && pending > 0 ? <span className="mn-hint tag">{t("menu.pending", { count: pending })}</span> : null}
          </li>
        ))}
        <li className="mn-li">
          <button type="button" className="mn-word" onClick={() => router.push(GAME_HOME)}>
            {t("menu.words.exit")}
          </button>
        </li>
      </ul>
      <EnergyCells />
    </nav>
  )
}
