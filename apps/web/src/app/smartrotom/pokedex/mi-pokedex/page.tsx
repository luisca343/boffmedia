"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { useRotomRequestGated } from "@/hooks/useRotomRequest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoffSession } from "@/services/useBoffSession"
import type { Registry } from "@/types/pokedex"
import { registriesWindow, weekActivity, type RegistryRow } from "../_utils/captureLog"
import { useDexBreakdown } from "../_hooks/useDexBreakdown"
import { DexHomeStyles } from "../_components/DexHomeStyles"
import { ScreenShell } from "../_components/ScreenShell"
import { PageHead } from "../_components/PageHead"
import { MineJournal } from "./_components/MineJournal"

/** The player's journal: figures, progress per region, capture calendar and timeline, goals, milestones. */
export default function MyPokedexPage() {
  const t = useTranslations("pokedex")
  const uuid = useRotomUuid()
  const { status } = useBoffSession()
  const signedOut = status === "unauthenticated" || (status === "authenticated" && !uuid)
  const { breakdown } = useDexBreakdown()
  // Last 90 days, capped at 500 rows: enough for the calendar, exact week totals and the streak.
  const window = useMemo(() => registriesWindow(), [])
  const registriesReq = useRotomRequestGated<Registry[]>(Boolean(uuid), PokemonService.getPokedexRegistries, uuid, window)
  const registries = registriesReq.data as RegistryRow[] | undefined
  const loading = !signedOut && (status === "loading" || registriesReq.isLoading)
  const week = useMemo(() => weekActivity(registries ?? []), [registries])

  return (
    <ScreenShell>
      <DexHomeStyles />
      <PageHead title={t("mine.title")} desc={t("mine.desc")} />
      <MineJournal breakdown={breakdown} registries={registries} loading={loading} signedOut={signedOut} week={week} />
    </ScreenShell>
  )
}
